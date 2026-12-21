import { createHash } from 'node:crypto'
import { buildReplyPrompt, parseAiDecision, sanitizeReply } from './knowledge.mjs'
import { AppError, parseAllowlist } from './store.mjs'

const MAX_REPLIES_PER_RUN = 8
const CONVERSATION_LIMIT = 12
const MODEL_TIMEOUT_MS = 25000

function normalizedNickname(value) {
  return String(value ?? '').normalize('NFKC').toLocaleLowerCase()
}

export function isAllowedByAllowlist(allowlist, nickname) {
  const wanted = parseAllowlist(allowlist)
  if (!wanted.length) return true
  const target = normalizedNickname(nickname)
  return wanted.some(name => normalizedNickname(name) === target)
}

/** The unanswered tail of a conversation: consecutive inbound bubbles after
 * the latest outbound bubble. Unknown directions stop the tail safely. */
export function trailingInboundMessages(messages) {
  if (!Array.isArray(messages) || !messages.length) return []
  const out = []
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message?.direction !== 'inbound') break
    out.unshift(message)
  }
  return out
}

export function incomingTextFromMessages(messages) {
  const texts = []
  for (const message of messages || []) {
    if (message?.kind !== 'text') continue
    const text = String(message.text ?? '').replace(/[ \t]+/g, ' ').trim()
    if (text) texts.push(text)
  }
  return texts.join('\n').slice(-1000)
}

/** A fingerprint over the whole visible history. Any added inbound bubble
 * changes it, including when the user repeats exactly the same text later. */
export function fingerprintHistory(contactKey, messages) {
  return createHash('sha256').update(JSON.stringify([
    contactKey,
    (messages || []).map(message => [
      message.direction, message.kind, message.text,
      message.awemeId, message.messageId,
    ]),
  ])).digest('hex').slice(0, 32)
}

function errorInfo(error) {
  return {
    code: error && typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? error.code : 'UNEXPECTED',
    detail: String(error?.detail || error?.message || error || '').slice(0, 300),
  }
}

class ModelUnavailableError extends Error {
  constructor(code, detail = '') {
    super(detail || code)
    this.code = code
    this.detail = detail
  }
}

export class AutoReplyEngine {
  constructor({ store, browser, getServices, onLogin, onLead, logger = console }) {
    this.store = store
    this.browser = browser
    this.getServices = getServices || (() => ({}))
    this.onLogin = onLogin || null
    this.onLead = onLead || null
    this.logger = logger
    this.timer = null
    this.running = false
    this.pendingWake = false
    this.disposed = false
    this.live = {
      baselineReady: false,
      running: false,
      failures: 0,
      lastCheckedAt: 0,
      nextCheckAt: 0,
      lastErrorCode: '',
      lastErrorDetail: '',
      lastTargets: 0,
      lastScanned: 0,
      lastScanErrors: 0,
    }
  }

  getLive() {
    return { ...this.live }
  }

  getModelStatus() {
    try {
      const { llm, agentDefaultModel } = this.getServices() || {}
      const selection = agentDefaultModel?.currentSelection?.()
      if (llm && typeof llm.stream === 'function' && selection?.provider && selection?.model) {
        return { available: true, provider: selection.provider, model: selection.model }
      }
    } catch {
      // A missing or changing model simply means fallback replies are used.
    }
    return { available: false }
  }

  resetBaseline() {
    this.live.baselineReady = false
    this.live.lastErrorCode = ''
    this.live.lastErrorDetail = ''
  }

  cancel() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.live.baselineReady = false
    this.live.nextCheckAt = 0
    this.live.lastErrorCode = ''
    this.live.lastErrorDetail = ''
  }

  _nextDelay() {
    let base
    try { base = Math.max(10, Number(this.store.readConfig().intervalSec) || 15) * 1000 } catch { base = 15000 }
    if (!this.live.failures) return base
    return Math.min(base * (2 ** Math.min(this.live.failures, 3)), 120000)
  }

  _arm(delay) {
    if (this.disposed) return
    if (this.timer) clearTimeout(this.timer)
    const wait = Math.max(0, Math.round(delay))
    this.live.nextCheckAt = Date.now() + wait
    this.timer = setTimeout(() => {
      this.timer = null
      this._tick().catch(error => {
        this.logger?.warn?.('[douyin-dm] timer tick failed:', errorInfo(error).code)
      })
    }, wait)
    this.timer.unref?.()
  }

  /** Called after enabling, reconnecting, or changing settings. */
  wake(delay = 120) {
    if (this.disposed) return
    if (this.running) {
      this.pendingWake = true
      return
    }
    this._arm(delay)
  }

  async _tick() {
    if (this.disposed) return
    const config = this.store.readConfig()
    if (!config.enabled) {
      this.live.baselineReady = false
      this.live.nextCheckAt = 0
      return
    }
    await this.runPoll('timer')
    if (this.disposed) return
    if (!this.store.readConfig().enabled) {
      this.live.baselineReady = false
      this.live.nextCheckAt = 0
      return
    }
    if (this.pendingWake) {
      this.pendingWake = false
      this._arm(120)
    } else {
      this._arm(this._nextDelay())
    }
  }

  /** Manual check: waits for the poll, then reschedules the next automatic one. */
  async checkNow(reason = 'manual') {
    if (this.disposed) return { ok: false, errorCode: 'DISPOSED' }
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    const result = await this.runPoll(reason)
    if (!this.disposed) {
      if (this.store.readConfig().enabled && !this.running) {
        if (this.pendingWake) {
          this.pendingWake = false
          this._arm(120)
        } else {
          this._arm(this._nextDelay())
        }
      } else if (!this.store.readConfig().enabled) {
        this.live.nextCheckAt = 0
      }
    }
    return result
  }

  dispose() {
    this.disposed = true
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.live.nextCheckAt = 0
  }

  async _callModel({ system, user }) {
    const { llm, agentDefaultModel } = this.getServices() || {}
    if (!llm || typeof llm.stream !== 'function') throw new ModelUnavailableError('AI_UNAVAILABLE')
    let selection
    try { selection = agentDefaultModel?.currentSelection?.() } catch { selection = null }
    if (!selection?.provider || !selection?.model) throw new ModelUnavailableError('AI_UNAVAILABLE')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS)
    timeout.unref?.()
    let output = ''
    try {
      for await (const chunk of llm.stream({
        provider: selection.provider,
        model: selection.model,
        system,
        messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
        maxTokens: 400,
        temperature: 0.4,
        signal: controller.signal,
      })) {
        if (!chunk) continue
        if (chunk.type === 'text-delta') {
          output += String(chunk.text || '')
        } else if (chunk.type === 'finish' && chunk.reason && !['stop', 'max-tokens'].includes(chunk.reason.kind)) {
          const failure = chunk.reason.failure
          throw new ModelUnavailableError('AI_FAILED', String(failure?.message || chunk.reason.kind).slice(0, 200))
        }
      }
    } catch (error) {
      if (error instanceof ModelUnavailableError) throw error
      throw new ModelUnavailableError('AI_FAILED', String(error?.message || error).slice(0, 200))
    } finally {
      clearTimeout(timeout)
    }
    return output
  }

  _recentHistory(target) {
    try {
      return this.store.readState().logs
        .filter(log => log.contact === target.name && log.status === 'sent' && log.reply)
        .slice(-2)
        .map(log => ({ user: log.incoming, assistant: log.reply }))
    } catch {
      return []
    }
  }

  _fallbackResult(config, reasonCode, reasonNote, contact = '') {
    const hasFallback = Boolean(String(config.fallback || '').trim())
    return {
      reply: hasFallback ? sanitizeReply(config.fallback) : '',
      evidence: '',
      contact: String(contact || ''),
      mode: hasFallback ? 'fallback' : 'none',
      note: hasFallback ? reasonNote : '没有命中知识库，且没有设置兜底回复',
      noteCode: hasFallback ? reasonCode : 'NO_FALLBACK',
    }
  }

  /** Produce a reply without sending it. The full saved knowledge text is the
   * only factual source; the model must also return a verbatim excerpt. */
  async generateReply({ config, text, target = { name: '' } }) {
    const knowledge = String(config.knowledge || '').trim()
    if (!knowledge) return this._fallbackResult(config, 'KB_EMPTY', '知识库为空')
    if (!this.getModelStatus().available) {
      return this._fallbackResult(config, 'AI_UNAVAILABLE_FALLBACK', '没有可用的默认模型')
    }
    try {
      const prompt = buildReplyPrompt({
        knowledge,
        text,
        persona: config.persona,
        history: this._recentHistory(target),
        collectContacts: config.collectContacts !== false,
      })
      const raw = await this._callModel(prompt)
      const decision = parseAiDecision(raw, knowledge)
      if (decision && decision.supported) {
        return {
          reply: decision.reply, evidence: decision.evidence, contact: decision.contact || '',
          mode: 'ai', note: '', noteCode: '',
        }
      }
      if (decision) {
        return this._fallbackResult(config, 'AI_DECLINED', 'AI 判断知识库没有直接答案', decision.contact || '')
      }
      return this._fallbackResult(config, 'AI_INVALID_FALLBACK', 'AI 输出不符合约定，或依据不是知识库原文')
    } catch {
      return this._fallbackResult(config, 'AI_FAILED_FALLBACK', 'AI 调用失败')
    }
  }

  async previewReply(text) {
    const incoming = String(text ?? '').trim().slice(0, 1000)
    if (!incoming) throw new AppError('INVALID_INPUT', '请输入要预览的私信内容')
    const config = this.store.readConfig()
    if (!String(config.knowledge || '').trim()) throw new AppError('KB_REQUIRED', '请先填写企业资料')
    const result = await this.generateReply({ config, text: incoming, target: { name: '' } })
    return {
      reply: result.reply,
      mode: result.mode,
      evidence: result.evidence || '',
      contact: result.contact || '',
      note: result.note || '',
      noteCode: result.noteCode || '',
    }
  }

  /**
   * One complete cycle: verify login, read the inbox list's unread markers, and
   * open only conversations that actually have an unread badge. Read rows are
   * never opened or inspected, even when their preview looks unanswered.
   */
  async runPoll(reason = 'timer') {
    if (this.disposed) return { ok: false, errorCode: 'DISPOSED' }
    if (this.running) return { ok: true, busy: true }
    const initial = this.store.readConfig()
    if (!initial.enabled) return { ok: true, skipped: 'disabled' }
    this.running = true
    this.live.running = true
    this.live.lastErrorCode = ''
    this.live.lastErrorDetail = ''
    const baselineAtStart = this.live.baselineReady
    let replied = 0
    let scanned = 0
    let targets = []
    let scanErrors = 0
    try {
      const login = await this.browser.checkLogin()
      this.onLogin?.(login)
      if (!login.loggedIn) {
        this.live.lastCheckedAt = Date.now()
        this.live.lastErrorCode = 'NOT_LOGGED_IN'
        this.live.lastErrorDetail = ''
        this.live.failures += 1
        return { ok: false, errorCode: 'NOT_LOGGED_IN' }
      }

      let page = await this.browser.ensureSitePage()
      targets = await this.browser.scanConversations(page, { limit: CONVERSATION_LIMIT })
      this.live.lastTargets = targets.length

      for (const target of targets) {
        if (this.disposed) break
        const config = this.store.readConfig()
        if (!config.enabled) break
        if (!target.unread) continue
        if (!isAllowedByAllowlist(config.allowlist, target.name)) continue

        let opened
        try {
          opened = await this.browser.openConversation(page, target)
        } catch (error) {
          scanErrors += 1
          this.live.lastErrorCode = errorInfo(error).code
          this.live.lastErrorDetail = errorInfo(error).detail
          continue
        }
        if (opened?.page) page = opened.page

        let messages
        try {
          messages = await this.browser.snapshot(page)
        } catch (error) {
          scanErrors += 1
          this.live.lastErrorCode = errorInfo(error).code
          this.live.lastErrorDetail = errorInfo(error).detail
          continue
        }
        scanned += 1
        const pending = trailingInboundMessages(messages)
        if (!pending.length) continue
        const fingerprint = fingerprintHistory(target.key, messages)
        if (this.store.hasSeen(target.key, fingerprint)) continue

        const incoming = incomingTextFromMessages(pending)
        if (!incoming) {
          this.store.markSeen(target.key, fingerprint)
          this.store.appendLog({
            contact: target.name,
            incoming: '[非文字消息]',
            reply: '',
            status: 'skipped',
            note: '目前只自动回复文字私信',
            noteCode: 'NON_TEXT',
          })
          continue
        }

        let decision
        try {
          decision = await this.generateReply({ config, text: incoming, target })
        } catch (error) {
          const info = errorInfo(error)
          decision = {
            reply: '', evidence: '', contact: '', mode: 'none',
            note: `生成回复失败 (${info.code})`, noteCode: 'REPLY_GENERATION_FAILED',
          }
        }

        // The contact is independent of whether the reply is grounded or a
        // fallback: the customer may leave a phone number while asking an
        // unrelated question. The switch is checked again right before writing.
        if (decision.contact && this.store.readConfig().collectContacts !== false) {
          const savedLead = this.store.appendLead({ nickname: target.name, contact: decision.contact })
          if (savedLead?.added && savedLead.lead) {
            try {
              const notified = this.onLead?.(savedLead.lead)
              if (notified && typeof notified.catch === 'function') notified.catch(() => {})
            } catch { /* a notification failure must not break auto-reply */ }
          }
        }

        if (!decision.reply) {
          // No fallback was configured/returned. Do not claim the message, so a
          // later check can answer it once settings or the model recover.
          const skippedCode = decision.noteCode || 'NO_FALLBACK'
          const alreadyLogged = this.store.readState().logs.slice(-4).some(log => {
            return log.contact === target.name && log.incoming === incoming
              && log.status === 'skipped' && !log.reply && log.noteCode === skippedCode
          })
          if (!alreadyLogged) {
            this.store.appendLog({
              contact: target.name,
              incoming,
              reply: '',
              status: 'skipped',
              mode: decision.mode || 'none',
              evidence: decision.evidence || '',
              note: decision.note || '知识库没有匹配答案，且未设置兜底回复',
              noteCode: skippedCode,
            })
          }
          continue
        }
        if (!this.store.readConfig().enabled) break
        // From this point the message is claimed. Even a failed send is not
        // retried automatically, because a missing receipt may mean it was sent.
        this.store.markSeen(target.key, fingerprint)
        let send
        try {
          send = await this.browser.sendText(page, opened.editor, decision.reply, target.name)
        } catch (error) {
          const info = errorInfo(error)
          send = { ok: false, error: info.code, detail: info.detail }
        }
        this.store.appendLog({
          contact: target.name,
          incoming,
          reply: decision.reply,
          status: send.ok ? 'sent' : 'failed',
          mode: decision.mode,
          evidence: decision.evidence || '',
          note: send.ok ? (decision.note || '') : (send.detail || '发送未确认，已停止自动重试'),
          noteCode: send.ok ? (decision.noteCode || '') : (send.error === 'SEND_UNCONFIRMED' ? 'SEND_UNCONFIRMED' : 'SEND_FAILED'),
        })
        if (send.ok) replied += 1
        if (replied >= MAX_REPLIES_PER_RUN) break
      }

      this.live.lastScanned = scanned
      this.live.lastScanErrors = scanErrors
      if (!this.live.baselineReady) {
        if (scanErrors === 0) {
          this.live.baselineReady = true
          this.live.lastErrorCode = ''
          this.live.lastErrorDetail = ''
        } else {
          this.live.lastErrorCode = 'BASELINE_INCOMPLETE'
        }
      }
      this.live.lastCheckedAt = Date.now()
      this.live.failures = 0
      return {
        ok: true,
        replied,
        scanned,
        baseline: !baselineAtStart && this.live.baselineReady,
        baselineReady: this.live.baselineReady,
        scanErrors,
      }
    } catch (error) {
      const info = errorInfo(error)
      this.live.lastCheckedAt = Date.now()
      this.live.failures += 1
      this.live.lastErrorCode = info.code
      this.live.lastErrorDetail = info.detail
      this.live.lastScanned = scanned
      this.live.lastScanErrors = scanErrors
      this.logger?.warn?.('[douyin-dm] check failed:', info.code, info.detail)
      return { ok: false, errorCode: info.code, detail: info.detail }
    } finally {
      this.running = false
      this.live.running = false
    }
  }
}
