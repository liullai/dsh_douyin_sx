import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AppError } from '../lib/store.mjs'
import { PluginRuntime } from '../lib/runtime.mjs'

const KNOWLEDGE = '【公司】我们做家居收纳。\n【发货】每天下午四点前下单，当天发货。'
const EVIDENCE = '每天下午四点前下单，当天发货。'

class FakeBrowser {
  constructor() {
    this.open = false
    this.login = { loggedIn: false, nickname: '' }
    this.connectError = null
    this.closed = false
  }

  isOpen() { return this.open }
  async openHomeAndLogin() {
    if (this.connectError) throw this.connectError
    this.open = true
    this.login = { loggedIn: true, nickname: '测试账号' }
    return { ...this.login }
  }
  async checkLogin() { return { ...this.login } }
  async close() { this.open = false; this.closed = true }
  async ensureSitePage() { return {} }
  async scanConversations() { return [] }
}

function makeRuntime(t, { connectError = null, withModel = true } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-ddm-runtime-'))
  const browser = new FakeBrowser()
  browser.connectError = connectError
  const llm = {
    async *stream() {
      yield { type: 'text-delta', text: '{"supported":false,"evidence":"","reply":""}' }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }
  const ctx = {
    get(name) {
      if (name === 'llm') return withModel ? llm : undefined
      if (name === 'agentDefaultModel') {
        return withModel ? { currentSelection: () => ({ provider: 'fake', model: 'fake-model' }) } : undefined
      }
      return undefined
    },
  }
  const runtime = new PluginRuntime({
    ctx, dataDir: join(directory, 'data'), browser, logger: { warn() {} },
  })
  t.after(async () => {
    await runtime.dispose()
    rmSync(directory, { recursive: true, force: true })
  })
  return { runtime, browser, llm }
}

test('enabling requires enterprise knowledge and a connected account; clearing knowledge while on is rejected', async t => {
  const { runtime } = makeRuntime(t)
  assert.throws(
    () => runtime.updateConfig({ enabled: true }),
    error => error instanceof AppError && error.code === 'KB_REQUIRED',
  )
  runtime.updateConfig({ knowledge: KNOWLEDGE })
  assert.equal(runtime.status().config.knowledgeChars, KNOWLEDGE.length)
  assert.throws(
    () => runtime.updateConfig({ enabled: true }),
    error => error instanceof AppError && error.code === 'NOT_CONNECTED',
  )
  assert.equal(runtime.status().config.enabled, false)

  const connecting = runtime.connect()
  assert.equal(connecting.ok, true)
  assert.equal(runtime.status().connection.connecting, true)
  await runtime.connectTask
  assert.equal(runtime.status().connection.loggedIn, true)
  assert.equal(runtime.status().connection.nickname, '测试账号')

  assert.equal(runtime.updateConfig({ enabled: true }).enabled, true)
  assert.equal(runtime.status().config.enabled, true)
  assert.equal(runtime.status().engine.baselineReady, false)
  assert.throws(
    () => runtime.updateConfig({ knowledge: '   ' }),
    error => error instanceof AppError && error.code === 'KB_REQUIRED_WHILE_ENABLED',
  )
  assert.equal(runtime.getConfig().knowledge, KNOWLEDGE)

  runtime.updateConfig({ enabled: false })
  assert.equal(runtime.status().config.enabled, false)
  assert.equal(runtime.status().engine.nextCheckAt, 0)
  assert.equal(runtime.updateConfig({ knowledge: '' }).knowledge, '')
})

test('enabling also requires an available default model', async t => {
  const { runtime } = makeRuntime(t, { withModel: false })
  runtime.updateConfig({ knowledge: KNOWLEDGE })
  runtime.connect()
  await runtime.connectTask
  assert.throws(
    () => runtime.updateConfig({ enabled: true }),
    error => error instanceof AppError && error.code === 'AI_REQUIRED',
  )
  assert.equal(runtime.getConfig().enabled, false)
})

test('settings updates keep the enterprise knowledge and increment the revision', async t => {
  const { runtime } = makeRuntime(t)
  runtime.updateConfig({ knowledge: KNOWLEDGE })
  const before = runtime.getConfig()
  const next = runtime.updateConfig({ persona: '简洁、礼貌。', intervalSec: 20, collectContacts: false, wechatNotify: false })
  assert.equal(next.persona, '简洁、礼貌。')
  assert.equal(next.intervalSec, 20)
  assert.equal(next.collectContacts, false)
  assert.equal(next.wechatNotify, false)
  assert.equal(runtime.status().config.collectContacts, false)
  assert.equal(runtime.status().config.wechatNotify, false)
  assert.equal(runtime.status().wechat.state, 'disconnected')
  assert.equal(runtime.status().wechat.connected, false)
  assert.equal(next.knowledge, KNOWLEDGE)
  assert.equal(next.revision, before.revision + 1)
  assert.equal(runtime.status().config.revision, next.revision)
})

test('connect failures are reported as a safe status error instead of throwing at the caller', async t => {
  const { runtime, browser } = makeRuntime(t)
  browser.connectError = Object.assign(new Error('launch failed'), { code: 'BROWSER_LAUNCH_FAILED', detail: 'spawn test' })
  runtime.connect()
  await runtime.connectTask
  const status = runtime.status()
  assert.equal(status.connection.connecting, false)
  assert.equal(status.connection.loggedIn, false)
  assert.equal(status.error.code, 'BROWSER_LAUNCH_FAILED')
  assert.equal(status.error.detail, 'spawn test')
})

test('reply preview runs the same grounded engine without sending and reports the evidence excerpt', async t => {
  const { runtime, browser, llm } = makeRuntime(t)
  await assert.rejects(() => runtime.previewReply('你好'), error => error instanceof AppError && error.code === 'KB_REQUIRED')
  runtime.updateConfig({ knowledge: KNOWLEDGE })
  llm.stream = async function* () {
    yield { type: 'text-delta', text: JSON.stringify({ supported: true, evidence: EVIDENCE, reply: '亲，四点前下单当天发货哦～', contact: '微信 xh_123' }) }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  const preview = await runtime.previewReply('请问什么时候发货？')
  assert.equal(preview.reply, '亲，四点前下单当天发货哦～')
  assert.equal(preview.mode, 'ai')
  assert.equal(preview.evidence, EVIDENCE)
  assert.equal(preview.contact, '微信 xh_123')
  assert.equal(preview.noteCode, '')
  assert.equal(runtime.status().leads.length, 0)
  assert.equal(browser.open, false)

  llm.stream = async function* () {
    yield { type: 'text-delta', text: '{"supported":false,"evidence":"","reply":""}' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  const declined = await runtime.previewReply('你们周末上班吗？')
  assert.equal(declined.reply, '这个问题我暂时不太确定，怕给你不准确的信息，换个问题问我吧～')
  assert.equal(declined.mode, 'fallback')
  assert.equal(declined.evidence, '')
  assert.equal(declined.noteCode, 'AI_DECLINED')

  runtime.store.appendLead({ nickname: '小红', contact: '微信 xh_123' })
  runtime.store.appendLead({ nickname: '小李', contact: '13800138000' })
  const leads = runtime.status().leads
  assert.deepEqual(leads.map(lead => [lead.nickname, lead.contact]), [['小李', '13800138000'], ['小红', '微信 xh_123']])

  for (let index = 0; index < 25; index += 1) {
    runtime.store.appendLead({ nickname: '用户' + index, contact: '1380000' + String(index).padStart(4, '0') })
  }
  const allLeads = runtime.status().leads
  assert.equal(allLeads.length, 27)
  assert.equal(allLeads[0].nickname, '用户24')
  assert.equal(allLeads.at(-1).nickname, '小红')
})
