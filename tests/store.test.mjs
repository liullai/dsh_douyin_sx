import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  AppError,
  DEFAULT_FALLBACK,
  LIMITS,
  Store,
  normalizeSettingsPatch,
  parseAllowlist,
} from '../lib/store.mjs'

function temporaryStore(t) {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-ddm-store-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  return { directory, store: new Store(directory) }
}

test('first run has simple safe defaults and an empty enterprise knowledge document', t => {
  const { store, directory } = temporaryStore(t)
  const config = store.readConfig()
  assert.equal(config.enabled, false)
  assert.equal(config.intervalSec, 15)
  assert.equal(config.fallback, DEFAULT_FALLBACK)
  assert.equal(config.knowledge, '')
  assert.equal('kb' in config, false)
  assert.match(readFileSync(join(directory, 'settings.json'), 'utf8'), /"enabled": false/)
})

test('the enterprise knowledge is one persisted free-form text document', t => {
  const { store, directory } = temporaryStore(t)
  const before = store.readConfig()
  const next = store.updateSettings({
    knowledge: '  【公司】我们做家居收纳。\r\n\r\n【发货】每天下午四点前下单，当天发货。  ',
  })
  assert.equal(next.knowledge, '【公司】我们做家居收纳。\n\n【发货】每天下午四点前下单，当天发货。')
  assert.equal(next.revision, before.revision + 1)
  assert.equal(next.persona, before.persona)
  assert.equal(next.enabled, false)

  const reloaded = new Store(directory)
  assert.equal(reloaded.readConfig().knowledge, next.knowledge)
  const unrelated = reloaded.updateSettings({ persona: '简洁、礼貌。' })
  assert.equal(unrelated.knowledge, next.knowledge)
  assert.throws(
    () => reloaded.updateSettings({ knowledge: '字'.repeat(LIMITS.knowledge + 1) }),
    error => error instanceof AppError && error.code === 'FIELD_TOO_LONG',
  )
  assert.throws(
    () => reloaded.updateSettings({ knowledge: ['不是文本'] }),
    error => error instanceof AppError && error.code === 'INVALID_INPUT',
  )
})

test('settings validation rejects bad values instead of silently clamping', t => {
  const { store } = temporaryStore(t)
  store.updateSettings({ knowledge: '【发货】当天发货。' })
  const current = store.readConfig()
  assert.throws(
    () => normalizeSettingsPatch(current, { intervalSec: 2 }),
    error => error instanceof AppError && error.code === 'INVALID_INTERVAL',
  )
  assert.throws(
    () => normalizeSettingsPatch(current, { enabled: 'yes' }),
    error => error instanceof AppError && error.code === 'INVALID_INPUT',
  )
  assert.throws(
    () => normalizeSettingsPatch(current, { persona: 'x'.repeat(LIMITS.persona + 1) }),
    error => error instanceof AppError && error.code === 'FIELD_TOO_LONG',
  )
  const next = store.updateSettings({
    persona: ' 简短、真诚。 ',
    fallback: ' 我稍后回复你。 ',
    allowlist: '小红，小李\n小红',
    intervalSec: '30',
  })
  assert.equal(next.persona, '简短、真诚。')
  assert.equal(next.fallback, '我稍后回复你。')
  assert.equal(next.intervalSec, 30)
  assert.equal(next.knowledge, '【发货】当天发货。')
  assert.equal(next.revision, current.revision + 1)
})

test('allowlist parsing keeps Chinese and English separators', () => {
  assert.deepEqual(parseAllowlist('小红, 小李\n小红；小张'), ['小红', '小李', '小张'])
  assert.deepEqual(parseAllowlist('   '), [])
})

test('seen fingerprints and recent logs are bounded, persisted, and retain evidence codes', t => {
  const { store, directory } = temporaryStore(t)
  const fingerprint = index => 'fingerprint-' + String(index).padStart(4, '0') + '-' + 'x'.repeat(16)
  for (let index = 0; index < LIMITS.seenPerContact + 5; index += 1) store.markSeen('peer:1', fingerprint(index))
  assert.equal(store.readState().seen['peer:1'].hashes.length, LIMITS.seenPerContact)
  assert.equal(store.hasSeen('peer:1', fingerprint(0)), false)
  assert.equal(store.hasSeen('peer:1', fingerprint(LIMITS.seenPerContact + 4)), true)

  for (let index = 0; index < LIMITS.logs + 3; index += 1) {
    store.appendLog({
      at: 1000 + index, contact: '小红', incoming: '问题 ' + index,
      reply: '回答 ' + index, status: 'sent', mode: 'ai',
      evidence: '每天下午四点前下单，当天发货。', note: '内部备注', noteCode: '',
    })
  }
  const state = store.readState()
  assert.equal(state.logs.length, LIMITS.logs)
  assert.equal(state.logs[0].incoming, '问题 3')
  assert.equal(state.logs[0].evidence, '每天下午四点前下单，当天发货。')
  assert.equal(state.lastReplyAt, 1000 + LIMITS.logs + 2)

  store.appendLog({
    contact: '小李', incoming: '你们周末上班吗？', reply: '', status: 'skipped',
    mode: 'none', noteCode: 'NO_FALLBACK', note: '没有命中，且未设置兜底',
  })

  const reloaded = new Store(directory)
  assert.equal(reloaded.readState().logs.length, LIMITS.logs)
  assert.equal(reloaded.readState().logs.at(-1).noteCode, 'NO_FALLBACK')
  assert.equal(reloaded.readState().logs.at(-1).evidence, '')
  assert.equal(reloaded.hasSeen('peer:1', fingerprint(LIMITS.seenPerContact + 4)), true)
})
