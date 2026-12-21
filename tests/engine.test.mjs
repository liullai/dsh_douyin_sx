import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AutoReplyEngine, isAllowedByAllowlist, trailingInboundMessages } from '../lib/engine.mjs'
import { Store } from '../lib/store.mjs'

const KNOWLEDGE = [
  '【公司】我们是一家做家居收纳的小店。',
  '【发货】每天下午四点前下单，当天发货。',
  '【退货】支持七天无理由退货，请保持商品完好。',
  '【营业时间】周一至周六 9:00-18:00。',
].join('\n')
const SHIPPING_EVIDENCE = '每天下午四点前下单，当天发货。'
const AI_REPLY = '亲，四点前下单当天发货哦～'
const FALLBACK = '这个问题我暂时不确定，换个问题问我吧～'

function outbound(id, text) {
  return { messageId: id, direction: 'outbound', kind: 'text', text, awemeId: '' }
}

function inbound(id, text, kind = 'text') {
  return { messageId: id, direction: 'inbound', kind, text, awemeId: '' }
}

class FakeBrowser {
  constructor(conversations) {
    this.conversations = conversations
    this.selected = null
    this.openedKeys = []
    this.sendAttempts = []
    this.failSend = false
    this.openErrors = new Set()
    this.loginState = { loggedIn: true, nickname: '测试账号' }
    this.messageCounter = 0
  }

  async checkLogin() { return { ...this.loginState } }
  async ensureSitePage() { return this }
  async scanConversations() {
    return Object.values(this.conversations).map(({ messages, ...target }) => ({
      ...target,
      unread: target.unread === true,
      unreadCount: target.unread === true ? (target.unreadCount || 1) : 0,
    }))
  }

  async openConversation(page, target) {
    this.openedKeys.push(target.key)
    if (this.openErrors.has(target.key)) {
      throw Object.assign(new Error('conversation unavailable'), { code: 'CONVERSATION_NOT_FOUND' })
    }
    if (!this.conversations[target.key]) throw Object.assign(new Error('missing'), { code: 'CONVERSATION_NOT_FOUND' })
    this.selected = target.key
    // Opening a chat in Douyin clears its unread badge.
    this.conversations[target.key].unread = false
    this.conversations[target.key].unreadCount = 0
    return { editor: { key: target.key }, page: this }
  }

  async snapshot() {
    if (!this.selected) throw new Error('no selected conversation')
    return structuredClone(this.conversations[this.selected].messages)
  }

  async sendText(page, editor, text, nickname = '') {
    this.sendAttempts.push({ key: this.selected, text, nickname })
    if (this.failSend) return { ok: false, error: 'SEND_UNCONFIRMED' }
    const conversation = this.conversations[this.selected]
    this.messageCounter += 1
    const messageId = 'out-' + this.messageCounter
    conversation.messages.push(outbound(messageId, text))
    return { ok: true, messageId }
  }

  addInbound(key, text, kind = 'text') {
    this.messageCounter += 1
    const conversation = this.conversations[key]
    conversation.messages.push(inbound('in-' + this.messageCounter, text, kind))
    conversation.unread = true
    conversation.unreadCount = (conversation.unreadCount || 0) + 1
  }
}

function makeHarness(t, { allowlist = '', conversations = null, knowledge = KNOWLEDGE, fallback = FALLBACK, collectContacts = true, onLead = null } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-ddm-engine-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const store = new Store(directory)
  store.updateSettings({
    enabled: true,
    persona: '亲切、简短，偶尔用～。',
    fallback,
    allowlist,
    collectContacts,
    knowledge,
  })
  const initialConversations = conversations || {
    'peer:xiaohong': {
      key: 'peer:xiaohong', name: '小红', peerId: 'xiaohong', conversationId: 'conv-xh',
      messages: [outbound('out-a', '您好')],
    },
    'peer:xiaoli': {
      key: 'peer:xiaoli', name: '小李', peerId: 'xiaoli', conversationId: 'conv-xl',
      messages: [outbound('out-a', '您好，已处理。')],
    },
  }
  for (const conversation of Object.values(initialConversations)) {
    if (typeof conversation.unread !== 'boolean') {
      conversation.unread = trailingInboundMessages(conversation.messages).length > 0
    }
    if (typeof conversation.unreadCount !== 'number') {
      conversation.unreadCount = conversation.unread ? Math.max(1, trailingInboundMessages(conversation.messages).length) : 0
    }
  }
  const browser = new FakeBrowser(initialConversations)
  const llm = {
    calls: [],
    behavior: { type: 'json', payload: { supported: true, evidence: SHIPPING_EVIDENCE, reply: AI_REPLY } },
    async *stream(options) {
      this.calls.push(options)
      if (this.behavior.type === 'throw') throw new Error('mock model offline')
      if (this.behavior.type === 'raw') {
        yield { type: 'text-delta', text: this.behavior.text }
        yield { type: 'finish', reason: { kind: 'stop' } }
        return
      }
      yield { type: 'text-delta', text: JSON.stringify(this.behavior.payload) }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }
  const model = { available: true }
  const services = () => ({
    llm: model.available ? llm : null,
    agentDefaultModel: { currentSelection: () => ({ provider: 'fake-provider', model: 'fake-model' }) },
  })
  const engine = new AutoReplyEngine({
    store, browser, getServices: services, onLogin: () => {}, onLead, logger: { warn() {} },
  })
  t.after(() => engine.dispose())
  return { store, browser, llm, model, engine, directory }
}

test('the first enabled scan replies to an existing unread conversation instead of marking it handled', async t => {
  const h = makeHarness(t, {
    conversations: {
      'peer:xiaohong': {
        key: 'peer:xiaohong', name: '小红', peerId: 'xiaohong', conversationId: 'conv-xh',
        messages: [inbound('in-a', '你好'), inbound('in-b', '你们什么时候发货？')],
      },
    },
  })
  assert.equal(trailingInboundMessages(h.browser.conversations['peer:xiaohong'].messages).length, 2)
  const result = await h.engine.runPoll('test')
  assert.equal(result.ok, true)
  assert.equal(result.baseline, true)
  assert.equal(result.baselineReady, true)
  assert.equal(result.replied, 1)
  assert.equal(h.browser.sendAttempts.length, 1)
  assert.equal(h.browser.sendAttempts[0].text, AI_REPLY)
  assert.equal(h.llm.calls.length, 1)
  assert.equal(h.store.readState().logs.length, 1)
  assert.equal(h.store.readState().logs[0].status, 'sent')
  assert.match(h.store.readState().logs[0].incoming, /你好/)
  assert.match(h.store.readState().logs[0].incoming, /你们什么时候发货/)

  const again = await h.engine.runPoll('test')
  assert.equal(again.ok, true)
  assert.equal(again.baseline, false)
  assert.equal(again.replied, 0)
  assert.equal(h.browser.sendAttempts.length, 1)
  assert.equal(h.store.readState().logs.length, 1)
})

test('only unread-marked conversations are opened; a read row with an inbound last message is never inspected', async t => {
  const h = makeHarness(t, {
    conversations: {
      'peer:read': {
        key: 'peer:read', name: '已读联系人', peerId: 'read', conversationId: 'conv-read',
        unread: false, unreadCount: 0,
        messages: [inbound('in-read', '之前看过、但还没回的消息')],
      },
      'peer:new': {
        key: 'peer:new', name: '未读联系人', peerId: 'new', conversationId: 'conv-new',
        unread: true, unreadCount: 2,
        messages: [inbound('in-1', '刚发来的第一条'), inbound('in-2', '刚发来的第二条')],
      },
    },
  })
  const first = await h.engine.runPoll('test')
  assert.equal(first.ok, true)
  assert.equal(first.replied, 1)
  assert.deepEqual(h.browser.openedKeys, ['peer:new'])
  assert.equal(h.browser.sendAttempts.length, 1)
  assert.equal(h.browser.sendAttempts[0].key, 'peer:new')
  const log = h.store.readState().logs.at(-1)
  assert.match(log.incoming, /刚发来的第一条/)
  assert.match(log.incoming, /刚发来的第二条/)
  assert.doesNotMatch(log.incoming, /之前看过/)

  const openedAfterFirst = h.browser.openedKeys.length
  const second = await h.engine.runPoll('test')
  assert.equal(second.replied, 0)
  assert.equal(h.browser.openedKeys.length, openedAfterFirst)
  assert.equal(h.llm.calls.length, 1)
  assert.equal(h.browser.openedKeys.includes('peer:read'), false)

  h.browser.addInbound('peer:read', '现在有新消息了：请问什么时候发货？')
  const third = await h.engine.runPoll('test')
  assert.equal(third.replied, 1)
  assert.equal(h.browser.openedKeys.at(-1), 'peer:read')
})

test('a new DM gets one AI reply grounded in the enterprise document, and repeated text later is new again', async t => {
  const h = makeHarness(t)
  await h.engine.runPoll('baseline')
  h.browser.addInbound('peer:xiaohong', '请问什么时候发货呀？')

  const first = await h.engine.runPoll('test')
  assert.equal(first.ok, true)
  assert.equal(first.replied, 1)
  assert.equal(h.llm.calls.length, 1)
  assert.equal(h.browser.sendAttempts.length, 1)
  assert.equal(h.browser.sendAttempts[0].text, AI_REPLY)
  assert.equal(h.browser.sendAttempts[0].nickname, '小红')
  assert.match(h.llm.calls[0].system, /唯一事实依据/)
  assert.match(h.llm.calls[0].system, /逐字摘录/)
  assert.match(h.llm.calls[0].messages[0].content[0].text, /亲切、简短/)
  assert.match(h.llm.calls[0].messages[0].content[0].text, /【发货】每天下午四点前下单，当天发货。/)
  assert.match(h.llm.calls[0].messages[0].content[0].text, /请问什么时候发货呀/)

  const log = h.store.readState().logs.at(-1)
  assert.equal(log.status, 'sent')
  assert.equal(log.mode, 'ai')
  assert.equal(log.contact, '小红')
  assert.equal(log.evidence, SHIPPING_EVIDENCE)
  assert.equal(log.noteCode, '')
  assert.equal(h.browser.conversations['peer:xiaohong'].messages.at(-1).direction, 'outbound')

  const repeatedPoll = await h.engine.runPoll('test')
  assert.equal(repeatedPoll.replied, 0)
  assert.equal(h.browser.sendAttempts.length, 1)
  assert.equal(h.llm.calls.length, 1)

  h.browser.addInbound('peer:xiaohong', '请问什么时候发货呀？')
  const later = await h.engine.runPoll('test')
  assert.equal(later.replied, 1)
  assert.equal(h.browser.sendAttempts.length, 2)
  assert.equal(h.llm.calls.length, 2)
  assert.equal(h.store.readState().logs.length, 2)
})

test('a contact left in an unread DM is stored separately with nickname and detail, deduplicated and kept out of logs', async t => {
  const h = makeHarness(t)
  await h.engine.runPoll('baseline')
  h.llm.behavior = {
    type: 'json',
    payload: { supported: true, evidence: SHIPPING_EVIDENCE, reply: AI_REPLY, contact: '138 0013 8000' },
  }
  h.browser.addInbound('peer:xiaohong', '我的手机号是 138 0013 8000，请问什么时候发货？')
  const result = await h.engine.runPoll('test')
  assert.equal(result.replied, 1)
  let state = h.store.readState()
  assert.equal(state.leads.length, 1)
  assert.equal(state.leads[0].nickname, '小红')
  assert.equal(state.leads[0].contact, '138 0013 8000')

  h.browser.addInbound('peer:xiaohong', '我的手机号是 138 0013 8000')
  await h.engine.runPoll('test')
  state = h.store.readState()
  assert.equal(state.logs.length, 2)
  assert.equal(state.leads.length, 1)
})

test('a contact is still stored when the AI declines the factual question and the fallback is sent', async t => {
  const h = makeHarness(t)
  await h.engine.runPoll('baseline')
  h.llm.behavior = {
    type: 'json',
    payload: { supported: false, evidence: '', reply: '', contact: '微信 xh_123' },
  }
  h.browser.addInbound('peer:xiaohong', '加我微信 xh_123，你们周末上班吗？')
  const result = await h.engine.runPoll('test')
  assert.equal(result.replied, 1)
  assert.equal(h.browser.sendAttempts.at(-1).text, FALLBACK)
  const state = h.store.readState()
  assert.equal(state.logs.at(-1).noteCode, 'AI_DECLINED')
  assert.equal(state.leads.length, 1)
  assert.equal(state.leads[0].nickname, '小红')
  assert.equal(state.leads[0].contact, '微信 xh_123')
})

test('onLead fires only when a new unique lead is stored', async t => {
  const received = []
  const h = makeHarness(t, { onLead: lead => received.push(lead) })
  await h.engine.runPoll('baseline')
  h.llm.behavior = {
    type: 'json',
    payload: { supported: true, evidence: SHIPPING_EVIDENCE, reply: AI_REPLY, contact: '微信 xh_123' },
  }
  h.browser.addInbound('peer:xiaohong', '微信 xh_123，请问什么时候发货？')
  await h.engine.runPoll('test')
  assert.equal(received.length, 1)
  assert.equal(received[0].nickname, '小红')
  assert.equal(received[0].contact, '微信 xh_123')

  h.browser.addInbound('peer:xiaohong', '微信 xh_123')
  await h.engine.runPoll('test')
  assert.equal(h.store.readState().leads.length, 1)
  assert.equal(received.length, 1)
})

test('collectContacts=false disables AI contact extraction and stores no lead', async t => {
  const h = makeHarness(t, { collectContacts: false })
  await h.engine.runPoll('baseline')
  h.llm.behavior = {
    type: 'json',
    payload: { supported: true, evidence: SHIPPING_EVIDENCE, reply: AI_REPLY, contact: '13800138000' },
  }
  h.browser.addInbound('peer:xiaohong', '电话 13800138000，请问什么时候发货？')
  const result = await h.engine.runPoll('test')
  assert.equal(result.replied, 1)
  assert.equal(h.store.readState().leads.length, 0)
  assert.match(h.llm.calls[0].system, /联系方式收集已关闭/)
  assert.match(h.llm.calls[0].system, /contact 都必须始终为空字符串/)
})

test('declines, model errors, malformed output and fabricated evidence all use the configured fallback', async t => {
  const h = makeHarness(t, {
    conversations: {
      'peer:xiaohong': {
        key: 'peer:xiaohong', name: '小红', peerId: 'xiaohong', conversationId: 'conv-xh',
        messages: [outbound('out-a', '您好')],
      },
    },
  })
  await h.engine.runPoll('baseline')

  h.llm.behavior = { type: 'json', payload: { supported: false, evidence: '', reply: '' } }
  h.browser.addInbound('peer:xiaohong', '可以便宜一点吗？')
  await h.engine.runPoll('test')
  assert.equal(h.browser.sendAttempts.at(-1).text, FALLBACK)
  let log = h.store.readState().logs.at(-1)
  assert.equal(log.mode, 'fallback')
  assert.equal(log.evidence, '')
  assert.equal(log.noteCode, 'AI_DECLINED')

  h.llm.behavior = { type: 'throw' }
  h.browser.addInbound('peer:xiaohong', '请问怎么退货？')
  await h.engine.runPoll('test')
  assert.equal(h.browser.sendAttempts.at(-1).text, FALLBACK)
  log = h.store.readState().logs.at(-1)
  assert.equal(log.mode, 'fallback')
  assert.equal(log.noteCode, 'AI_FAILED_FALLBACK')

  h.llm.behavior = { type: 'raw', text: '我觉得可以直接回答，不按 JSON。' }
  h.browser.addInbound('peer:xiaohong', '你们什么时候发货？')
  await h.engine.runPoll('test')
  assert.equal(h.browser.sendAttempts.at(-1).text, FALLBACK)
  log = h.store.readState().logs.at(-1)
  assert.equal(log.mode, 'fallback')
  assert.equal(log.noteCode, 'AI_INVALID_FALLBACK')

  h.llm.behavior = {
    type: 'json',
    payload: { supported: true, evidence: '每天上午发货，一小时内送达。', reply: '每天上午发货哦～' },
  }
  h.browser.addInbound('peer:xiaohong', '今天发货吗？')
  await h.engine.runPoll('test')
  assert.equal(h.browser.sendAttempts.at(-1).text, FALLBACK)
  log = h.store.readState().logs.at(-1)
  assert.equal(log.mode, 'fallback')
  assert.equal(log.evidence, '')
  assert.equal(log.noteCode, 'AI_INVALID_FALLBACK')

  const callsBeforeUnavailable = h.llm.calls.length
  h.model.available = false
  h.browser.addInbound('peer:xiaohong', '支持退货吗？')
  await h.engine.runPoll('test')
  assert.equal(h.browser.sendAttempts.at(-1).text, FALLBACK)
  assert.equal(h.llm.calls.length, callsBeforeUnavailable)
  log = h.store.readState().logs.at(-1)
  assert.equal(log.mode, 'fallback')
  assert.equal(log.noteCode, 'AI_UNAVAILABLE_FALLBACK')
  assert.equal(h.browser.sendAttempts.length, 5)
})

test('with no fallback configured, an unread DM is opened once, skipped, and not repeatedly inspected', async t => {
  const h = makeHarness(t, {
    fallback: '',
    conversations: {
      'peer:xiaohong': {
        key: 'peer:xiaohong', name: '小红', peerId: 'xiaohong', conversationId: 'conv-xh',
        messages: [outbound('out-a', '您好')],
      },
    },
  })
  await h.engine.runPoll('baseline')
  h.llm.behavior = { type: 'json', payload: { supported: false, evidence: '', reply: '' } }
  h.browser.addInbound('peer:xiaohong', '你们周末上班吗？')
  const result = await h.engine.runPoll('test')
  assert.equal(result.replied, 0)
  assert.equal(h.browser.sendAttempts.length, 0)
  const log = h.store.readState().logs.at(-1)
  assert.equal(log.status, 'skipped')
  assert.equal(log.reply, '')
  assert.equal(log.mode, 'none')
  assert.equal(log.noteCode, 'NO_FALLBACK')
  assert.equal(h.store.readState().seen['peer:xiaohong'], undefined)

  const next = await h.engine.runPoll('test')
  assert.equal(next.replied, 0)
  assert.equal(h.llm.calls.length, 1)
  assert.equal(h.store.readState().logs.length, 1)
  assert.equal(h.browser.sendAttempts.length, 0)
  assert.equal(h.browser.openedKeys.length, 1)
})

test('non-text messages are skipped and never sent a guessed reply', async t => {
  const h = makeHarness(t, {
    conversations: {
      'peer:xiaohong': {
        key: 'peer:xiaohong', name: '小红', peerId: 'xiaohong', conversationId: 'conv-xh',
        messages: [outbound('out-a', '您好')],
      },
    },
  })
  await h.engine.runPoll('baseline')
  h.browser.addInbound('peer:xiaohong', '', 'image')
  const result = await h.engine.runPoll('test')
  assert.equal(result.replied, 0)
  assert.equal(h.browser.sendAttempts.length, 0)
  const log = h.store.readState().logs.at(-1)
  assert.equal(log.status, 'skipped')
  assert.equal(log.incoming, '[非文字消息]')
  assert.equal(log.noteCode, 'NON_TEXT')

  const again = await h.engine.runPoll('test')
  assert.equal(again.replied, 0)
  assert.equal(h.store.readState().logs.length, 1)
})

test('allowlist filters who is opened; send failures are claimed once and never blindly retried', async t => {
  assert.equal(isAllowedByAllowlist('', '任何人'), true)
  assert.equal(isAllowedByAllowlist('小红, 小李', '小红'), true)
  assert.equal(isAllowedByAllowlist('小红', '小王'), false)

  const h = makeHarness(t, { allowlist: '小红' })
  await h.engine.runPoll('baseline')
  assert.deepEqual(h.browser.openedKeys, [])

  const xiaoliBefore = h.browser.conversations['peer:xiaoli'].messages.length
  h.browser.addInbound('peer:xiaohong', '请问什么时候发货？')
  h.browser.addInbound('peer:xiaoli', '请问什么时候发货？')
  await h.engine.runPoll('test')
  assert.equal(h.browser.sendAttempts.length, 1)
  assert.equal(h.browser.sendAttempts[0].key, 'peer:xiaohong')
  assert.equal(h.browser.openedKeys.includes('peer:xiaoli'), false)
  assert.equal(h.browser.conversations['peer:xiaoli'].messages.length, xiaoliBefore + 1)

  h.browser.failSend = true
  h.browser.addInbound('peer:xiaohong', '再问一下什么时候发货？')
  await h.engine.runPoll('test')
  let log = h.store.readState().logs.at(-1)
  assert.equal(log.status, 'failed')
  assert.equal(log.reply, AI_REPLY)
  assert.equal(log.evidence, SHIPPING_EVIDENCE)
  assert.equal(log.noteCode, 'SEND_UNCONFIRMED')
  const attemptsAfterFailure = h.browser.sendAttempts.length
  h.browser.failSend = false
  await h.engine.runPoll('test')
  assert.equal(h.browser.sendAttempts.length, attemptsAfterFailure)
})

test('an unreadable conversation leaves the first scan incomplete and is answered on a later check', async t => {
  const h = makeHarness(t, { allowlist: '小红' })
  h.browser.addInbound('peer:xiaohong', '这是刚发来的新问题：什么时候发货？')
  h.browser.openErrors.add('peer:xiaohong')
  const first = await h.engine.runPoll('test')
  assert.equal(first.ok, true)
  assert.equal(first.baselineReady, false)
  assert.equal(first.scanErrors, 1)
  assert.equal(h.engine.getLive().baselineReady, false)
  assert.equal(h.engine.getLive().lastErrorCode, 'BASELINE_INCOMPLETE')
  assert.equal(h.llm.calls.length, 0)
  assert.equal(h.browser.sendAttempts.length, 0)

  h.browser.openErrors.clear()
  const second = await h.engine.runPoll('test')
  assert.equal(second.baselineReady, true)
  assert.equal(second.replied, 1)
  assert.equal(h.browser.sendAttempts.length, 1)
  assert.equal(h.llm.calls.length, 1)

  const third = await h.engine.runPoll('test')
  assert.equal(third.replied, 0)
  assert.equal(h.browser.sendAttempts.length, 1)
})
