import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DouyinBrowser, findBrowserExecutable } from '../lib/douyin-browser.mjs'
import { AutoReplyEngine } from '../lib/engine.mjs'
import { Store } from '../lib/store.mjs'
import { startFixtureServer } from './fixture-server.mjs'

const browserExecutable = findBrowserExecutable()
const skip = browserExecutable ? false : 'Chrome or Edge is not installed on this machine'

test('real browser selectors read, switch, send and verify a reply on the local DM fixture', { skip, timeout: 90000 }, async t => {
  const server = await startFixtureServer()
  const directory = mkdtempSync(join(tmpdir(), 'dsh-ddm-browser-'))
  const browser = new DouyinBrowser({
    profileDir: join(directory, 'profile'),
    homeUrl: server.url + '/jingxuan',
    browserExecutable,
    headless: true,
  })
  try {
    const login = await browser.openHomeAndLogin()
    assert.equal(login.loggedIn, true)
    assert.equal(login.nickname, '测试账号')

    const page = await browser.ensureSitePage()
    const targets = await browser.scanConversations(page)
    assert.deepEqual(targets.map(item => item.name), ['小红', '小李'])
    assert.deepEqual(targets.map(item => item.key), ['peer:peer-xiaohong', 'peer:peer-xiaoli'])
    assert.deepEqual(targets.map(item => [item.unread, item.unreadCount]), [[true, 2], [false, 0]])
    const xiaohong = targets.find(item => item.name === '小红')
    const xiaoli = targets.find(item => item.name === '小李')

    const opened = await browser.openConversation(page, xiaohong)
    const before = await browser.snapshot(page)
    assert.deepEqual(before.map(message => [message.direction, message.text]), [
      ['inbound', '你好'],
      ['inbound', '你们什么时候发货？'],
    ])
    assert.ok(before.every(message => message.messageId.startsWith('dom:')))

    const reply = '亲，下午四点前下单当天发货哦～'
    const sent = await browser.sendText(page, opened.editor, reply, xiaohong.name)
    assert.equal(sent.ok, true)
    assert.match(sent.messageId, /^dom:/)
    const afterSend = await browser.snapshot(page)
    assert.deepEqual(afterSend.at(-1).direction, 'outbound')
    assert.equal(afterSend.at(-1).text, reply)
    assert.equal(server.state.conversations[0].messages.at(-1).from, 'me')
    assert.equal(server.state.conversations[0].messages.at(-1).text, reply)
    const afterSendTargets = await browser.scanConversations(page)
    assert.deepEqual(afterSendTargets.map(item => [item.unread, item.unreadCount]), [[false, 0], [false, 0]])

    // Simulate a real page whose chat header does not expose a "title" class:
    // switching must still be confirmed by the changed message history.
    await page.evaluate(() => { document.getElementById('chat-title').className = 'chat-head-name' })
    await browser.openConversation(page, xiaoli)
    const second = await browser.snapshot(page)
    assert.deepEqual(second.map(message => [message.direction, message.text]), [['outbound', '您好，已处理。']])

    await browser.openConversation(page, xiaohong)
    const back = await browser.snapshot(page)
    assert.equal(back.at(-1).text, reply)
    assert.equal(back.at(-1).direction, 'outbound')

    await assert.rejects(
      () => browser.openConversation(page, { key: 'name:没有这个人', name: '没有这个人', peerId: '', conversationId: '' }),
      error => error?.code === 'CONVERSATION_NOT_FOUND',
    )
  } finally {
    await browser.close().catch(() => {})
    await server.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

test('engine + real browser fixture: replies to an existing unanswered DM, then a new DM, without duplicates', { skip, timeout: 90000 }, async t => {
  const server = await startFixtureServer()
  const directory = mkdtempSync(join(tmpdir(), 'dsh-ddm-e2e-'))
  const browser = new DouyinBrowser({
    profileDir: join(directory, 'profile'),
    homeUrl: server.url + '/jingxuan',
    browserExecutable,
    headless: true,
  })
  let engine
  try {
    const login = await browser.openHomeAndLogin()
    assert.equal(login.loggedIn, true)
    const store = new Store(join(directory, 'data'))
    store.updateSettings({
      enabled: true,
      knowledge: '【公司】我们是一家做家居收纳的小店。\n【发货】每天下午四点前下单，当天发货。',
      persona: '亲切、简短，偶尔用～。',
      fallback: '这个问题我暂时不确定，换个问题问我吧～',
    })
    const llm = {
      calls: 0,
      async *stream() {
        this.calls += 1
        yield {
          type: 'text-delta',
          text: JSON.stringify({
            supported: true,
            evidence: '每天下午四点前下单，当天发货。',
            reply: '亲，四点前下单当天发货哦～',
          }),
        }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }
    engine = new AutoReplyEngine({
      store, browser, onLogin: () => {}, logger: { warn() {} },
      getServices: () => ({
        llm,
        agentDefaultModel: { currentSelection: () => ({ provider: 'fake-provider', model: 'fake-model' }) },
      }),
    })

    const initialLength = server.state.conversations[0].messages.length
    const first = await engine.runPoll('first')
    assert.equal(first.ok, true)
    assert.equal(first.baseline, true)
    assert.equal(first.baselineReady, true)
    assert.equal(first.replied, 1)
    assert.equal(llm.calls, 1)
    let messages = server.state.conversations[0].messages
    assert.equal(messages.length, initialLength + 1)
    assert.equal(messages.at(-1).from, 'me')
    assert.equal(messages.at(-1).text, '亲，四点前下单当天发货哦～')
    let log = store.readState().logs.at(-1)
    assert.equal(log.status, 'sent')
    assert.equal(log.mode, 'ai')
    assert.equal(log.contact, '小红')
    assert.equal(log.evidence, '每天下午四点前下单，当天发货。')
    assert.match(log.incoming, /你好/)
    assert.match(log.incoming, /你们什么时候发货/)

    const noDuplicate = await engine.runPoll('test')
    assert.equal(noDuplicate.replied, 0)
    assert.equal(llm.calls, 1)
    assert.equal(server.state.conversations[0].messages.length, messages.length)

    await browser.page.evaluate(() => window.__fixture.pushInbound('peer-xiaohong', '请问你们几点发货呀？'))
    const result = await engine.runPoll('test')
    assert.equal(result.ok, true)
    assert.equal(result.replied, 1)
    assert.equal(llm.calls, 2)
    messages = server.state.conversations[0].messages
    assert.equal(messages.at(-1).from, 'me')
    assert.equal(messages.at(-1).text, '亲，四点前下单当天发货哦～')
    log = store.readState().logs.at(-1)
    assert.equal(log.status, 'sent')
    assert.equal(log.mode, 'ai')
    assert.equal(log.contact, '小红')
    assert.equal(log.evidence, '每天下午四点前下单，当天发货。')
    assert.match(log.incoming, /请问你们几点发货呀/)

    const again = await engine.runPoll('test')
    assert.equal(again.replied, 0)
    assert.equal(llm.calls, 2)
    assert.equal(server.state.conversations[0].messages.length, messages.length)
  } finally {
    engine?.dispose()
    await browser.close().catch(() => {})
    await server.close()
    rmSync(directory, { recursive: true, force: true })
  }
})
