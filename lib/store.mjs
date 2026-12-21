import { randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const DEFAULT_PERSONA = '你是一位真诚、耐心的抖音私信助理。说话自然、简短、有温度，不夸张承诺；每次回复控制在 1～3 句、120 字以内。'
export const DEFAULT_FALLBACK = '这个问题我暂时不太确定，怕给你不准确的信息，换个问题问我吧～'
export const DEFAULT_INTERVAL = 15
export const LIMITS = Object.freeze({
  persona: 2000,
  fallback: 300,
  allowlist: 1000,
  knowledge: 30000,
  logs: 80,
  seenPerContact: 120,
  contacts: 300,
})

const LOG_STATUSES = new Set(['sent', 'failed', 'skipped'])
const LOG_MODES = new Set(['ai', 'fallback', 'none', ''])

/** An error whose code is safe to expose to the plugin UI. */
export class AppError extends Error {
  constructor(code, message, status = 400, detail = '') {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = status
    this.detail = detail
  }
}

export function defaultConfig() {
  return {
    revision: 1,
    enabled: false,
    persona: DEFAULT_PERSONA,
    fallback: DEFAULT_FALLBACK,
    allowlist: '',
    collectContacts: true,
    wechatNotify: true,
    intervalSec: DEFAULT_INTERVAL,
    knowledge: '',
    updatedAt: 0,
  }
}

function defaultState() {
  return { logs: [], leads: [], seen: {}, lastReplyAt: 0 }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function cleanText(value) {
  return String(value ?? '').replace(/\r\n?/g, '\n').trim()
}

function clip(value, max) {
  return String(value ?? '').slice(0, max)
}

export function parseAllowlist(value) {
  const seen = new Set()
  const names = []
  for (const part of String(value ?? '').split(/[,，、;；\r\n]+/u)) {
    const name = part.trim()
    if (!name || seen.has(name)) continue
    seen.add(name)
    names.push(name)
  }
  return names
}

/** Validate and apply a settings patch. Never accepts internal fields. */
export function normalizeSettingsPatch(current, patch) {
  if (!isPlainObject(patch)) throw new AppError('INVALID_INPUT', '设置格式不正确')
  const next = { ...current }
  if ('knowledge' in patch) {
    if (typeof patch.knowledge !== 'string') throw new AppError('INVALID_INPUT', '企业资料必须是文字')
    const knowledge = cleanText(patch.knowledge)
    if (knowledge.length > LIMITS.knowledge) {
      throw new AppError('FIELD_TOO_LONG', `企业资料最多 ${LIMITS.knowledge} 字，请精简后再保存`)
    }
    next.knowledge = knowledge
  }
  if ('persona' in patch) {
    if (typeof patch.persona !== 'string') throw new AppError('INVALID_INPUT', '人设必须是文字')
    const persona = cleanText(patch.persona)
    if (persona.length > LIMITS.persona) throw new AppError('FIELD_TOO_LONG', 'AI 人设过长')
    next.persona = persona
  }
  if ('fallback' in patch) {
    if (typeof patch.fallback !== 'string') throw new AppError('INVALID_INPUT', '兜底回复必须是文字')
    const fallback = cleanText(patch.fallback).replace(/\s+/g, ' ')
    if (fallback.length > LIMITS.fallback) throw new AppError('FIELD_TOO_LONG', '兜底回复过长')
    next.fallback = fallback
  }
  if ('allowlist' in patch) {
    if (typeof patch.allowlist !== 'string') throw new AppError('INVALID_INPUT', '回复名单必须是文字')
    const allowlist = cleanText(patch.allowlist)
    if (allowlist.length > LIMITS.allowlist) throw new AppError('FIELD_TOO_LONG', '回复名单过长')
    next.allowlist = allowlist
  }
  if ('collectContacts' in patch) {
    if (typeof patch.collectContacts !== 'boolean') throw new AppError('INVALID_INPUT', '联系方式收集开关必须是布尔值')
    next.collectContacts = patch.collectContacts
  }
  if ('wechatNotify' in patch) {
    if (typeof patch.wechatNotify !== 'boolean') throw new AppError('INVALID_INPUT', '微信通知开关必须是布尔值')
    next.wechatNotify = patch.wechatNotify
  }
  if ('intervalSec' in patch) {
    const interval = Number(patch.intervalSec)
    if (!Number.isFinite(interval) || !Number.isInteger(interval) || interval < 10 || interval > 300) {
      throw new AppError('INVALID_INTERVAL', '检查间隔需要是 10 到 300 之间的整数秒')
    }
    next.intervalSec = interval
  }
  if ('enabled' in patch) {
    if (typeof patch.enabled !== 'boolean') throw new AppError('INVALID_INPUT', '自动回复开关必须是布尔值')
    next.enabled = patch.enabled
  }
  next.revision = (Number(current.revision) || 1) + 1
  next.updatedAt = Date.now()
  return next
}

function sanitizeConfig(raw) {
  const base = defaultConfig()
  if (!isPlainObject(raw)) return base
  const config = { ...base }
  if (Number.isInteger(raw.revision) && raw.revision > 0) config.revision = raw.revision
  if (typeof raw.enabled === 'boolean') config.enabled = raw.enabled
  if (typeof raw.persona === 'string') config.persona = cleanText(raw.persona).slice(0, LIMITS.persona)
  if (typeof raw.fallback === 'string') config.fallback = cleanText(raw.fallback).replace(/\s+/g, ' ').slice(0, LIMITS.fallback)
  if (typeof raw.allowlist === 'string') config.allowlist = cleanText(raw.allowlist).slice(0, LIMITS.allowlist)
  if (typeof raw.collectContacts === 'boolean') config.collectContacts = raw.collectContacts
  if (typeof raw.wechatNotify === 'boolean') config.wechatNotify = raw.wechatNotify
  if (typeof raw.knowledge === 'string') config.knowledge = cleanText(raw.knowledge).slice(0, LIMITS.knowledge)
  if (Number.isInteger(raw.intervalSec) && raw.intervalSec >= 10 && raw.intervalSec <= 300) {
    config.intervalSec = raw.intervalSec
  }
  if (typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)) config.updatedAt = raw.updatedAt
  return config
}

function sanitizeState(raw) {
  const state = defaultState()
  if (!isPlainObject(raw)) return state
  if (Array.isArray(raw.logs)) {
    state.logs = raw.logs
      .filter(item => isPlainObject(item) && LOG_STATUSES.has(item.status))
      .slice(-LIMITS.logs)
      .map(item => ({
        id: String(item.id || randomUUID()),
        at: Number(item.at) || 0,
        contact: clip(item.contact, 120),
        incoming: clip(item.incoming, 800),
        reply: clip(item.reply, 800),
        status: item.status,
        mode: LOG_MODES.has(item.mode) ? item.mode : '',
        evidence: clip(item.evidence, 300),
        note: clip(item.note, 240),
        noteCode: clip(item.noteCode, 80),
      }))
  }
  const entries = isPlainObject(raw.seen) ? Object.entries(raw.seen) : []
  for (const [key, value] of entries.slice(-LIMITS.contacts)) {
    const cleanKey = clip(key, 400)
    const rawHashes = Array.isArray(value) ? value : (isPlainObject(value) && Array.isArray(value.hashes) ? value.hashes : [])
    const hashes = [...new Set(rawHashes.filter(x => typeof x === 'string' && x.length >= 8 && x.length <= 128))]
      .slice(-LIMITS.seenPerContact)
    if (!cleanKey || !hashes.length) continue
    state.seen[cleanKey] = {
      hashes,
      at: isPlainObject(value) && Number.isFinite(value.at) ? value.at : 0,
    }
  }
  if (Array.isArray(raw.leads)) {
    state.leads = raw.leads
      .filter(item => isPlainObject(item) && typeof item.nickname === 'string' && typeof item.contact === 'string'
        && item.nickname.trim() && item.contact.trim())
      .map(item => ({
        id: String(item.id || randomUUID()),
        at: Number(item.at) || 0,
        nickname: clip(item.nickname.replace(/\s+/gu, ' ').trim(), 120),
        contact: clip(item.contact.replace(/\s+/gu, ' ').trim(), 300),
      }))
  }
  if (Number.isFinite(raw.lastReplyAt)) state.lastReplyAt = raw.lastReplyAt
  return state
}

function readJson(file, fallback) {
  if (!existsSync(file)) return fallback
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    try { copyFileSync(file, `${file}.corrupt-${Date.now()}.bak`) } catch { /* best effort */ }
    return fallback
  }
}

function writeJson(file, value) {
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(temp, JSON.stringify(value, null, 2), 'utf8')
  renameSync(temp, file)
}

/** Synchronous JSON-file store. DSH is single-threaded, so the small
 * read-modify-write operations here never interleave. */
export class Store {
  constructor(directory) {
    this.directory = directory
    this.settingsFile = join(directory, 'settings.json')
    this.stateFile = join(directory, 'state.json')
    mkdirSync(directory, { recursive: true })
    this.config = sanitizeConfig(readJson(this.settingsFile, defaultConfig()))
    this.state = sanitizeState(readJson(this.stateFile, defaultState()))
    if (!existsSync(this.settingsFile)) this.#writeConfig()
    if (!existsSync(this.stateFile)) this.#writeState()
  }

  #writeConfig() {
    writeJson(this.settingsFile, this.config)
  }

  #writeState() {
    writeJson(this.stateFile, this.state)
  }

  readConfig() {
    return structuredClone(this.config)
  }

  readState() {
    return structuredClone(this.state)
  }

  clearSeen() {
    this.state.seen = {}
    this.#writeState()
  }

  updateSettings(patch) {
    const next = normalizeSettingsPatch(this.config, patch)
    this.config = next
    this.#writeConfig()
    return structuredClone(next)
  }

  hasSeen(contactKey, fingerprint) {
    return this.state.seen[contactKey]?.hashes.includes(fingerprint) === true
  }

  markSeen(contactKey, fingerprint) {
    const now = Date.now()
    const existing = this.state.seen[contactKey]
    const hashes = existing === undefined
      ? [fingerprint]
      : [...existing.hashes.filter(item => item !== fingerprint), fingerprint]
    if (existing === undefined && Object.keys(this.state.seen).length >= LIMITS.contacts) {
      const oldest = Object.entries(this.state.seen).sort((a, b) => a[1].at - b[1].at)[0]
      if (oldest) delete this.state.seen[oldest[0]]
    }
    this.state.seen[contactKey] = { hashes: hashes.slice(-LIMITS.seenPerContact), at: now }
    this.#writeState()
  }

  appendLog(input) {
    const now = Date.now()
    const entry = {
      id: randomUUID(),
      at: Number(input?.at) || now,
      contact: clip(input?.contact, 120),
      incoming: clip(input?.incoming, 800),
      reply: clip(input?.reply, 800),
      status: LOG_STATUSES.has(input?.status) ? input.status : 'skipped',
      mode: LOG_MODES.has(input?.mode) ? input.mode : '',
      evidence: clip(input?.evidence, 300),
      note: clip(input?.note, 240),
      noteCode: clip(input?.noteCode, 80),
    }
    this.state.logs.push(entry)
    if (this.state.logs.length > LIMITS.logs) this.state.logs = this.state.logs.slice(-LIMITS.logs)
    if (entry.status === 'sent') this.state.lastReplyAt = entry.at
    this.#writeState()
    return structuredClone(entry)
  }

  /** Store a contact detail the AI extracted from a customer's message. The
   * same nickname + detail pair is kept once; a different detail adds a row. */
  appendLead(input) {
    const now = Date.now()
    const nickname = clip(String(input?.nickname ?? '').replace(/\s+/gu, ' ').trim(), 120)
    const contact = clip(String(input?.contact ?? '').replace(/\s+/gu, ' ').trim(), 300)
    if (!nickname || !contact) return { added: false, lead: null }
    const existing = this.state.leads.find(item => item.nickname === nickname && item.contact === contact)
    if (existing) return { added: false, lead: structuredClone(existing) }
    const entry = { id: randomUUID(), at: Number(input?.at) || now, nickname, contact }
    this.state.leads.push(entry)
    this.#writeState()
    return { added: true, lead: structuredClone(entry) }
  }
}
