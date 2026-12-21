import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AppError } from '../lib/store.mjs'
import { WeChatNotifier, formatLeadMessage } from '../lib/wechat.mjs'

function response(value, status = 200) {
  const text = JSON.stringify(value)
  return { ok: status >= 200 && status < 300, status, text: async () => text }
}

async function waitFor(check, timeout = 1500) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await check()) return
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  throw new Error('Timed out waiting for WeChat notifier state')
}

function temporaryData(t) {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-ddm-wechat-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function seed(dir, extra = {}) {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'wechat.json'), JSON.stringify({
    bot_token: 'bot-token-seed', ilink_bot_id: 'bot@im.bot', baseurl: 'https://ilink.example',
    ilink_user_id: 'user-1', context_token: 'ctx-seed', context_from_user_id: 'user-1',
    context_captured_at: 1, connected_at: 1, pending: [], last_notification: null, ...extra,
  }, null, 2))
}

test('QR login waits for the first WeChat message, captures context and sends the test notification', async t => {
  const dir = temporaryData(t)
  const requests = []
  let qrPolls = 0
  const fetchImpl = async (url, options = {}) => {
    const target = String(url)
    const body = options.body ? JSON.parse(options.body) : null
    requests.push({ url: target, method: options.method || 'GET', body })
    if (target.includes('/ilink/bot/get_bot_qrcode')) {
      return response({ qrcode: 'qr-value', qrcode_img_content: 'https://qr.example/wx' })
    }
    if (target.includes('/ilink/bot/get_qrcode_status')) {
      qrPolls += 1
      if (qrPolls === 1) return response({ status: 'wait' })
      if (qrPolls === 2) return response({ status: 'scaned' })
      return response({
        status: 'confirmed', bot_token: 'bot-token-new', ilink_bot_id: 'bot-new@im.bot',
        baseurl: 'https://ilink.example', ilink_user_id: 'user-new',
      })
    }
    if (target.includes('/ilink/bot/getupdates')) {
      return response({ ret: 0, get_updates_buf: 'cursor-1', msgs: [{ from_user_id: 'user-new', context_token: 'ctx-new' }] })
    }
    if (target.includes('/ilink/bot/sendmessage')) return response({ message_id: 42 })
    throw new Error('Unexpected URL: ' + target)
  }
  const notifier = new WeChatNotifier({
    dataDir: dir, fetchImpl, sleep: async () => {}, qrToDataUrl: async () => 'data:image/png;base64,AAAA',
  })
  t.after(() => notifier.dispose())

  const initial = await notifier.startConnect()
  assert.ok(initial.qrDataUrl.startsWith('data:image/png'))
  assert.ok(['waiting_scan', 'scanned'].includes(initial.state))

  await waitFor(() => notifier.getStatus().state === 'connected')
  const status = notifier.getStatus()
  assert.equal(status.connected, true)
  assert.equal(status.qrDataUrl, '')
  assert.equal(status.pendingCount, 0)
  assert.equal(status.lastNotification?.status, 'sent')
  assert.equal(status.lastNotification?.kind, 'test')
  assert.equal(JSON.stringify(status).includes('bot-token-new'), false)
  assert.equal(JSON.stringify(status).includes('ctx-new'), false)

  const sent = requests.find(item => item.url.includes('/ilink/bot/sendmessage'))
  assert.equal(sent.body.msg.to_user_id, 'user-new')
  assert.equal(sent.body.msg.context_token, 'ctx-new')
  assert.match(sent.body.msg.item_list[0].text_item.text, /微信通知测试/)
  assert.equal(sent.method, 'POST')

  const saved = JSON.parse(readFileSync(join(dir, 'wechat.json'), 'utf8'))
  assert.equal(saved.bot_token, 'bot-token-new')
  assert.equal(saved.context_token, 'ctx-new')
  assert.equal(saved.ilink_user_id, 'user-new')
  assert.equal(saved.context_from_user_id, 'user-new')
})

test('a newly added lead is sent with its nickname, contact detail and time', async t => {
  const dir = temporaryData(t)
  seed(dir)
  const sent = []
  const fetchImpl = async (url, options = {}) => {
    if (String(url).includes('/ilink/bot/sendmessage')) {
      const body = JSON.parse(options.body)
      sent.push({ url: String(url), body })
      return response({ message_id: 99 })
    }
    throw new Error('Unexpected URL: ' + url)
  }
  const notifier = new WeChatNotifier({ dataDir: dir, fetchImpl, sleep: async () => {} })
  t.after(() => notifier.dispose())
  await notifier.init()
  assert.equal(notifier.getStatus().state, 'connected')

  const lead = { id: 'lead-1', at: new Date('2026-12-21T08:00:00Z').getTime(), nickname: '小红', contact: '微信 xh_123' }
  const result = await notifier.notifyLead(lead)
  assert.equal(result.ok, true)
  assert.equal(sent.length, 1)
  const text = sent[0].body.msg.item_list[0].text_item.text
  assert.equal(sent[0].body.msg.context_token, 'ctx-seed')
  assert.match(text, /新客户联系方式/)
  assert.match(text, /昵称：小红/)
  assert.match(text, /联系方式：微信 xh_123/)
  assert.match(text, /时间：/)
  const status = notifier.getStatus()
  assert.equal(status.lastNotification?.status, 'sent')
  assert.equal(status.lastNotification?.kind, 'lead')
  assert.equal(status.pendingCount, 0)
  assert.match(formatLeadMessage(lead), /小红/)
})

test('context expiry queues a lead, waits for a fresh WeChat context, then retries it', async t => {
  const dir = temporaryData(t)
  seed(dir, { context_token: 'ctx-old' })
  let sendCalls = 0
  const sent = []
  let releaseUpdates
  const updatesGate = new Promise(resolve => { releaseUpdates = resolve })
  const fetchImpl = async (url, options = {}) => {
    const target = String(url)
    if (target.includes('/ilink/bot/sendmessage')) {
      sendCalls += 1
      sent.push(JSON.parse(options.body))
      if (sendCalls === 1) return response({ ret: -2, errmsg: 'prepare failed' })
      return response({ message_id: 100 })
    }
    if (target.includes('/ilink/bot/getupdates')) {
      await updatesGate
      return response({ ret: 0, get_updates_buf: 'cursor-2', msgs: [{ from_user_id: 'user-1', context_token: 'ctx-fresh' }] })
    }
    throw new Error('Unexpected URL: ' + target)
  }
  const notifier = new WeChatNotifier({ dataDir: dir, fetchImpl, sleep: async () => {} })
  t.after(() => notifier.dispose())
  await notifier.init()
  const result = await notifier.notifyLead({ id: 'lead-2', nickname: '小李', contact: '13800138000', at: 2000 })
  assert.equal(result.ok, false)
  assert.equal(result.queued, true)
  assert.equal(notifier.getStatus().state, 'waiting_inbound')
  assert.equal(notifier.getStatus().pendingCount, 1)
  assert.equal(notifier.getStatus().lastNotification?.status, 'failed')
  assert.equal(sent[0].msg.context_token, 'ctx-old')

  releaseUpdates()
  await waitFor(() => notifier.getStatus().state === 'connected' && notifier.getStatus().pendingCount === 0)
  assert.equal(sent.length, 2)
  assert.equal(sent[1].msg.context_token, 'ctx-fresh')
  assert.match(sent[1].msg.item_list[0].text_item.text, /小李/)
  assert.equal(notifier.getStatus().lastNotification?.status, 'sent')
  assert.equal(notifier.getStatus().lastNotification?.kind, 'lead')
})

test('a phone number challenge can be submitted before the QR login is confirmed', async t => {
  const dir = temporaryData(t)
  const polls = []
  const fetchImpl = async (url, options = {}) => {
    const target = String(url)
    if (target.includes('/ilink/bot/get_bot_qrcode')) {
      return response({ qrcode: 'qr-value', qrcode_img_content: 'https://qr.example/wx' })
    }
    if (target.includes('/ilink/bot/get_qrcode_status')) {
      polls.push(target)
      return target.includes('verify_code=1234')
        ? response({ status: 'confirmed', bot_token: 'tok', ilink_bot_id: 'bot@im.bot', baseurl: 'https://ilink.example', ilink_user_id: 'user-1' })
        : response({ status: 'need_verifycode' })
    }
    if (target.includes('/ilink/bot/getupdates')) {
      return response({ ret: 0, get_updates_buf: 'cursor-1', msgs: [{ from_user_id: 'user-1', context_token: 'ctx-1' }] })
    }
    if (target.includes('/ilink/bot/sendmessage')) return response({ message_id: 7 })
    throw new Error('Unexpected URL: ' + target)
  }
  const notifier = new WeChatNotifier({
    dataDir: dir, fetchImpl, sleep: async () => { await new Promise(resolve => setImmediate(resolve)) },
    qrToDataUrl: async () => 'data:image/png;base64,AAAA',
  })
  t.after(() => notifier.dispose())
  await notifier.startConnect()
  await waitFor(() => notifier.getStatus().state === 'need_verifycode')
  assert.throws(() => notifier.submitVerifyCode('abc'), error => error instanceof AppError && error.code === 'WECHAT_INVALID_CODE')
  notifier.submitVerifyCode('1234')
  await waitFor(() => notifier.getStatus().state === 'connected')
  assert.ok(polls.some(url => url.includes('verify_code=1234')))
  assert.equal(notifier.getStatus().lastNotification?.status, 'sent')
})
