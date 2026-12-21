/**
 * ClawBot / iLink notifier for newly collected customer contact details.
 *
 * Login and messaging follow the public protocol documented in
 * https://github.com/Tencent/openclaw-weixin. Tokens and context tokens stay
 * in a local file under the plugin data directory and are never returned by
 * getStatus(). The WeChat side requires an inbound message before a bot can
 * push to a newly bound chat, so the connection flow waits for that message
 * and captures its context_token before sending the first test notification.
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import QRCode from 'qrcode'
import { AppError } from './store.mjs'

const FIXED_BASE = 'https://ilinkai.weixin.qq.com'
const APP_VERSION_NUMBER = String(0x00030000) // 3.0.0
const BASE_INFO = { channel_version: '3.0.0', bot_agent: 'DeepSeekHarness/1.1.0' }
const TEST_TEXT = [
  '【抖音私信 · 微信通知测试】',
  '这是一条测试消息，用于确认留资通知通道已连通。',
  '正式通知将包含：昵称、联系方式、时间。',
].join('\n')

function clip(value, max) {
  return String(value ?? '').slice(0, max)
}

function normalizeLast(raw) {
  if (!raw || typeof raw !== 'object') return null
  const status = raw.status === 'sent' || raw.status === 'failed' ? raw.status : ''
  if (!status) return null
  const kind = raw.kind === 'test' || raw.kind === 'lead' ? raw.kind : 'lead'
  return {
    status,
    kind,
    at: Number.isFinite(raw.at) ? raw.at : 0,
    error: clip(raw.error, 240),
  }
}

export function formatLeadMessage(lead) {
  const when = new Date(Number(lead?.at) || Date.now())
  const stamp = Number.isNaN(when.getTime()) ? '' : when.toLocaleString('zh-CN', { hour12: false })
  return [
    '【新客户联系方式】',
    '昵称：' + String(lead?.nickname || '—'),
    '联系方式：' + String(lead?.contact || '—'),
    '时间：' + stamp,
  ].join('\n')
}

export class WeChatNotifier {
  constructor({ dataDir, logger = console, fetchImpl = globalThis.fetch, sleep = null, now = () => Date.now(), qrToDataUrl = null }) {
    if (!dataDir) throw new Error('WeChatNotifier requires dataDir')
    this.dataDir = dataDir
    this.file = join(dataDir, 'wechat.json')
    this.logger = logger
    this.fetch = fetchImpl
    this.sleep = sleep || (ms => new Promise(resolve => setTimeout(resolve, ms)))
    this.now = now
    this.qrToDataUrl = qrToDataUrl || (text => QRCode.toDataURL(text, { width: 340, margin: 1, errorCorrectionLevel: 'M' }))
    this.disposed = false
    this.generation = 0
    this.abortCtl = null
    this.codeWaiter = null
    this.sendChain = Promise.resolve()
    this.data = this.#readData()
    const hasCredential = Boolean(this.data.bot_token && this.data.ilink_user_id)
    this.live = {
      state: hasCredential ? (this.data.context_token ? 'connected' : 'waiting_inbound') : 'disconnected',
      error: '',
      verifyCodeError: '',
      qrDataUrl: '',
    }
    mkdirSync(dataDir, { recursive: true })
  }

  #readData() {
    const empty = {
      bot_token: '', ilink_bot_id: '', baseurl: '', ilink_user_id: '',
      context_token: '', context_from_user_id: '', context_captured_at: 0, connected_at: 0,
      updates_buf: '', pending: [], last_notification: null,
    }
    if (!existsSync(this.file)) return empty
    let raw
    try { raw = JSON.parse(readFileSync(this.file, 'utf8')) } catch { return empty }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty
    const pending = Array.isArray(raw.pending)
      ? raw.pending.filter(item => item && typeof item === 'object' && typeof item.text === 'string' && item.text.trim())
        .map(item => ({
          id: String(item.id || randomUUID()),
          text: clip(item.text, 2000),
          at: Number.isFinite(item.at) ? item.at : 0,
        }))
      : []
    const pendingIds = new Set()
    const dedupedPending = pending.filter(item => {
      if (pendingIds.has(item.id)) return false
      pendingIds.add(item.id)
      return true
    })
    return {
      ...empty,
      bot_token: typeof raw.bot_token === 'string' ? raw.bot_token : '',
      ilink_bot_id: typeof raw.ilink_bot_id === 'string' ? raw.ilink_bot_id : '',
      baseurl: typeof raw.baseurl === 'string' && /^https:\/\//i.test(raw.baseurl) ? raw.baseurl : '',
      ilink_user_id: typeof raw.ilink_user_id === 'string' ? raw.ilink_user_id : '',
      context_token: typeof raw.context_token === 'string' ? raw.context_token : '',
      context_from_user_id: typeof raw.context_from_user_id === 'string' ? raw.context_from_user_id : '',
      context_captured_at: Number.isFinite(raw.context_captured_at) ? raw.context_captured_at : 0,
      connected_at: Number.isFinite(raw.connected_at) ? raw.connected_at : 0,
      updates_buf: typeof raw.updates_buf === 'string' ? raw.updates_buf : '',
      pending: dedupedPending,
      last_notification: normalizeLast(raw.last_notification),
    }
  }

  #persist() {
    mkdirSync(this.dataDir, { recursive: true })
    const temp = `${this.file}.${process.pid}.${Date.now()}.tmp`
    writeFileSync(temp, JSON.stringify(this.data, null, 2), { encoding: 'utf8', mode: 0o600 })
    renameSync(temp, this.file)
  }

  #newGeneration() {
    this.generation += 1
    try { this.abortCtl?.abort() } catch { /* ignore */ }
    this.abortCtl = new AbortController()
    this.#releaseCodeWaiter(null)
    return this.generation
  }

  #releaseCodeWaiter(value) {
    const waiter = this.codeWaiter
    this.codeWaiter = null
    try { waiter?.resolve(value) } catch { /* ignore */ }
  }

  #waitForCode(gen) {
    return new Promise(resolve => {
      if (this.generation !== gen || this.disposed) { resolve(null); return }
      this.codeWaiter = { gen, resolve }
    })
  }

  async init() {
    if (this.disposed) return
    if (!this.data.bot_token || !this.data.ilink_user_id) return
    if (this.data.context_token) {
      this.live.state = 'connected'
      if (this.data.pending.length) {
        const gen = this.generation
        this.#serial(() => this.#flushPendingNow(gen)).catch(() => {})
      }
      return
    }
    this.live.state = 'waiting_inbound'
    const gen = this.#newGeneration()
    void this.#waitForContext(gen).then(captured => {
      if (captured) return this.#afterContext(gen, { announce: false })
    }).catch(() => {})
  }

  getStatus() {
    const state = this.live.state
    const hasCredential = Boolean(this.data.bot_token && this.data.ilink_user_id)
    return {
      configured: hasCredential,
      connected: state === 'connected' && Boolean(this.data.context_token),
      state,
      error: this.live.error || '',
      qrDataUrl: ['waiting_scan', 'scanned', 'need_verifycode'].includes(state) ? this.live.qrDataUrl : '',
      verifyCodeError: state === 'need_verifycode' ? (this.live.verifyCodeError || '') : '',
      boundAt: this.data.connected_at || 0,
      contextCapturedAt: this.data.context_captured_at || 0,
      pendingCount: this.data.pending.length,
      lastNotification: this.data.last_notification,
    }
  }

  #commonHeaders() {
    return { 'iLink-App-Id': 'bot', 'iLink-App-ClientVersion': APP_VERSION_NUMBER }
  }

  #postHeaders(token) {
    const headers = {
      ...this.#commonHeaders(),
      'Content-Type': 'application/json',
      AuthorizationType: 'ilink_bot_token',
      'X-WECHAT-UIN': Buffer.from(String(randomBytes(4).readUInt32BE(0)), 'utf8').toString('base64'),
    }
    if (token) headers.Authorization = 'Bearer ' + token
    return headers
  }

  async #request(url, options, timeoutMs, signal) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    timer.unref?.()
    const onAbort = () => controller.abort()
    if (signal) signal.addEventListener('abort', onAbort, { once: true })
    try {
      const response = await this.fetch(url, { ...options, signal: controller.signal })
      const raw = await response.text()
      return { ok: Boolean(response.ok), status: Number(response.status) || 0, raw }
    } finally {
      clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', onAbort)
    }
  }

  #parse(raw) {
    try { return JSON.parse(raw) } catch { return null }
  }

  #isContextFailure(result) {
    return result?.ret === -2 || result?.ret === -14
      || /prepare failed|context[_ ]?token|session timeout/i.test(String(result?.errmsg || result?.error || ''))
  }

  #restoreAfterFailedConnect(message) {
    this.live.qrDataUrl = ''
    this.live.verifyCodeError = ''
    this.live.error = message
    if (this.data.bot_token && this.data.context_token) {
      this.live.state = 'connected'
    } else if (this.data.bot_token) {
      this.live.state = 'waiting_inbound'
    } else {
      this.live.state = 'error'
    }
  }

  async startConnect() {
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    this.#newGeneration()
    this.live.state = 'waiting_scan'
    this.live.error = ''
    this.live.verifyCodeError = ''
    this.live.qrDataUrl = ''
    let qr
    try {
      const response = await this.#request(FIXED_BASE + '/ilink/bot/get_bot_qrcode?bot_type=3', {
        method: 'POST',
        headers: this.#postHeaders(),
        body: JSON.stringify({ local_token_list: [] }),
      }, 20000, this.abortCtl?.signal)
      if (!response.ok) throw new Error('HTTP ' + response.status)
      qr = this.#parse(response.raw)
      if (!qr || typeof qr.qrcode !== 'string' || !qr.qrcode || typeof qr.qrcode_img_content !== 'string' || !qr.qrcode_img_content) {
        throw new Error('QR response is missing qrcode fields')
      }
    } catch (error) {
      const detail = String(error?.message || error).slice(0, 200)
      this.#restoreAfterFailedConnect('无法获取微信绑定二维码，请检查网络后重试。')
      throw new AppError('WECHAT_CONNECT_FAILED', '无法获取微信绑定二维码，请检查网络后重试', 502, detail)
    }
    let dataUrl
    try {
      dataUrl = await this.qrToDataUrl(qr.qrcode_img_content)
    } catch (error) {
      this.#restoreAfterFailedConnect('无法生成绑定二维码，请稍后重试。')
      throw new AppError('WECHAT_CONNECT_FAILED', '无法生成绑定二维码，请稍后重试', 502, String(error?.message || error).slice(0, 200))
    }
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    this.live.qrDataUrl = dataUrl
    this.live.state = 'waiting_scan'
    const gen = this.generation
    void this.#qrLoop(gen, qr.qrcode).catch(error => {
      this.logger?.warn?.('[douyin-dm] wechat QR loop stopped:', String(error?.message || error).slice(0, 160))
      if (this.generation === gen) this.#restoreAfterFailedConnect('微信连接过程出错，请重新连接。')
    })
    return this.getStatus()
  }

  submitVerifyCode(code) {
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    if (this.live.state !== 'need_verifycode' || !this.codeWaiter || this.codeWaiter.gen !== this.generation) {
      throw new AppError('WECHAT_NOT_WAITING_CODE', '当前不需要输入验证数字', 409)
    }
    const clean = String(code ?? '').trim()
    if (!/^\d{1,12}$/u.test(clean)) throw new AppError('WECHAT_INVALID_CODE', '请输入手机微信上显示的数字', 400)
    this.live.verifyCodeError = ''
    this.#releaseCodeWaiter(clean)
    return this.getStatus()
  }

  async #qrLoop(gen, qrcode) {
    let apiBase = FIXED_BASE
    let pendingCode = ''
    let lastStatus = ''
    const deadline = this.now() + 10 * 60 * 1000
    const sleep = ms => this.sleep(ms)
    while (this.generation === gen && !this.disposed) {
      if (this.now() > deadline) {
        this.#restoreAfterFailedConnect('等待微信扫码超时，请重新连接。')
        return
      }
      let response
      try {
        let url = apiBase + '/ilink/bot/get_qrcode_status?qrcode=' + encodeURIComponent(qrcode)
        if (pendingCode) url += '&verify_code=' + encodeURIComponent(pendingCode)
        response = await this.#request(url, { method: 'GET', headers: this.#commonHeaders() }, 40000, this.abortCtl?.signal)
      } catch {
        if (this.generation !== gen || this.disposed) return
        await sleep(1000)
        continue
      }
      if (this.generation !== gen || this.disposed) return
      if (!response.ok) { await sleep(1000); continue }
      const payload = this.#parse(response.raw)
      if (!payload) { await sleep(500); continue }
      const status = String(payload.status || '')
      if (status !== lastStatus) lastStatus = status

      if (status.includes('need_verifycode')) {
        if (pendingCode) {
          pendingCode = ''
          this.live.verifyCodeError = '数字不正确，请重新输入。'
        }
        this.live.state = 'need_verifycode'
        const code = await this.#waitForCode(gen)
        if (this.generation !== gen || this.disposed || code === null) return
        pendingCode = code
        continue
      }
      if (status === 'scaned') {
        pendingCode = ''
        this.live.state = 'scanned'
        await sleep(500)
        continue
      }
      if (status === 'scaned_but_redirect' && payload.redirect_host) {
        apiBase = 'https://' + payload.redirect_host
        await sleep(300)
        continue
      }
      if (status === 'expired') {
        this.#restoreAfterFailedConnect('微信绑定二维码已过期，请重新连接。')
        return
      }
      if (status === 'verify_code_blocked') {
        this.#restoreAfterFailedConnect('验证数字错误次数过多，请重新连接微信。')
        return
      }
      if (status === 'binded_redirect') {
        this.#restoreAfterFailedConnect('这个微信已绑定过机器人，未签发新凭据；可直接使用已有连接。')
        return
      }
      if (status === 'confirmed') {
        if (!payload.bot_token || !payload.ilink_bot_id || !payload.ilink_user_id) {
          this.#restoreAfterFailedConnect('微信没有返回完整的绑定信息，请重新连接。')
          return
        }
        this.data = {
          ...this.data,
          bot_token: payload.bot_token,
          ilink_bot_id: payload.ilink_bot_id,
          baseurl: typeof payload.baseurl === 'string' && /^https:\/\//i.test(payload.baseurl) ? payload.baseurl : apiBase,
          ilink_user_id: payload.ilink_user_id,
          connected_at: Date.now(),
          context_token: '',
          context_from_user_id: '',
          context_captured_at: 0,
          updates_buf: '',
        }
        this.#persist()
        this.live.qrDataUrl = ''
        this.live.verifyCodeError = ''
        this.live.error = ''
        this.live.state = 'waiting_inbound'
        const captured = await this.#waitForContext(gen)
        if (captured && this.generation === gen && !this.disposed) {
          await this.#afterContext(gen, { announce: true })
        }
        return
      }
      await sleep(500)
    }
  }

  async #waitForContext(gen) {
    const sleep = ms => this.sleep(ms)
    let cursor = this.data.updates_buf || ''
    while (this.generation === gen && !this.disposed) {
      const apiBase = String(this.data.baseurl || FIXED_BASE).replace(/\/+$/u, '')
      let response
      try {
        response = await this.#request(apiBase + '/ilink/bot/getupdates', {
          method: 'POST', headers: this.#postHeaders(this.data.bot_token),
          body: JSON.stringify({ get_updates_buf: cursor, base_info: BASE_INFO }),
        }, 40000, this.abortCtl?.signal)
      } catch {
        if (this.generation !== gen || this.disposed) return false
        await sleep(1500)
        continue
      }
      if (this.generation !== gen || this.disposed) return false
      if (!response.ok) { await sleep(1500); continue }
      const payload = this.#parse(response.raw)
      if (!payload) { await sleep(500); continue }
      if (payload.ret !== undefined && payload.ret !== 0) { await sleep(1500); continue }
      if (typeof payload.get_updates_buf === 'string' && payload.get_updates_buf) cursor = payload.get_updates_buf
      const messages = Array.isArray(payload.msgs) ? payload.msgs : []
      const withContext = messages.filter(message => message && typeof message.context_token === 'string' && message.context_token && message.from_user_id)
      if (withContext.length) {
        const latest = withContext[withContext.length - 1]
        this.data.context_token = latest.context_token
        this.data.context_from_user_id = latest.from_user_id
        this.data.context_captured_at = Date.now()
        this.data.updates_buf = cursor
        this.#persist()
        this.live.state = 'connected'
        this.live.error = ''
        this.live.qrDataUrl = ''
        this.live.verifyCodeError = ''
        return true
      }
      await sleep(500)
    }
    return false
  }

  async #afterContext(gen, { announce }) {
    await this.#serial(() => this.#flushPendingNow(gen))
    if (this.generation !== gen || this.disposed || this.live.state !== 'connected') return
    if (announce) {
      await this.#serial(() => this.#sendTestNow())
    }
  }

  #serial(task) {
    const run = this.sendChain.then(task, task)
    this.sendChain = run.then(() => undefined, () => undefined)
    return run
  }

  #appendPending(entry) {
    if (this.data.pending.some(item => item.id === entry.id)) return
    this.data.pending.push({ id: entry.id, text: entry.text, at: entry.at || Date.now() })
    this.#persist()
  }

  #setLast(status, kind, error = '') {
    this.data.last_notification = { status, kind, at: Date.now(), error: clip(error, 240) }
    this.#persist()
  }

  async #sendRaw(text) {
    const apiBase = String(this.data.baseurl || FIXED_BASE).replace(/\/+$/u, '')
    const body = {
      msg: {
        from_user_id: '',
        to_user_id: this.data.context_from_user_id || this.data.ilink_user_id,
        client_id: 'dsh-douyin-' + randomUUID(),
        message_type: 2,
        message_state: 2,
        context_token: this.data.context_token,
        item_list: [{ type: 1, text_item: { text } }],
      },
      base_info: BASE_INFO,
    }
    try {
      const response = await this.#request(apiBase + '/ilink/bot/sendmessage', {
        method: 'POST', headers: this.#postHeaders(this.data.bot_token), body: JSON.stringify(body),
      }, 25000, this.abortCtl?.signal)
      const parsed = this.#parse(response.raw)
      const ok = response.ok && Boolean(parsed) && typeof parsed === 'object'
        && (parsed.ret === undefined || parsed.ret === 0)
      return {
        ok,
        ret: parsed?.ret,
        errmsg: parsed?.errmsg || '',
        httpStatus: response.status,
        messageId: parsed?.message_id || null,
        error: ok ? '' : (parsed?.errmsg || ('HTTP ' + response.status)),
      }
    } catch (error) {
      return { ok: false, error: String(error?.message || error).slice(0, 240) }
    }
  }

  #beginReactivation() {
    if (this.disposed || !this.data.bot_token) return
    const gen = this.#newGeneration()
    this.live.state = 'waiting_inbound'
    this.live.qrDataUrl = ''
    this.live.verifyCodeError = ''
    this.live.error = '微信通知会话已过期，请在微信的 ClawBot 对话里给机器人发送任意一句话，以重新激活通知。'
    void this.#waitForContext(gen).then(captured => {
      if (captured && this.generation === gen && !this.disposed) return this.#afterContext(gen, { announce: false })
    }).catch(() => {})
  }

  async #flushPendingNow(gen) {
    while (this.generation === gen && !this.disposed && this.live.state === 'connected' && this.data.pending.length) {
      const item = this.data.pending[0]
      const sent = await this.#sendRaw(item.text)
      if (this.generation !== gen || this.disposed) return
      if (sent.ok) {
        this.data.pending.shift()
        this.#setLast('sent', 'lead')
        continue
      }
      this.#setLast('failed', 'lead', sent.error)
      if (this.#isContextFailure(sent)) this.#beginReactivation()
      return
    }
  }

  async #sendLeadNow(entry) {
    if (!this.data.bot_token || !this.data.ilink_user_id) return { ok: false, skipped: true }
    if (this.live.state !== 'connected' || !this.data.context_token) {
      this.#appendPending(entry)
      return { ok: true, queued: true }
    }
    if (this.data.pending.length) {
      this.#appendPending(entry)
      await this.#flushPendingNow(this.generation)
      return { ok: true, queued: this.data.pending.some(item => item.id === entry.id) }
    }
    const sent = await this.#sendRaw(entry.text)
    if (sent.ok) {
      this.#setLast('sent', 'lead')
      return { ok: true }
    }
    this.#appendPending(entry)
    this.#setLast('failed', 'lead', sent.error)
    if (this.#isContextFailure(sent)) this.#beginReactivation()
    return { ok: false, queued: true, error: sent.error }
  }

  /** Queue a new lead notification. Only leads returned as newly added by the
   * store should be passed here, so duplicates are not sent again. */
  notifyLead(lead) {
    if (this.disposed) return Promise.resolve({ ok: false, skipped: true })
    const id = String(lead?.id || randomUUID())
    const text = formatLeadMessage(lead)
    const entry = { id, text, at: Number(lead?.at) || Date.now() }
    return this.#serial(() => this.#sendLeadNow(entry)).catch(error => {
      this.logger?.warn?.('[douyin-dm] wechat lead notification failed:', String(error?.message || error).slice(0, 160))
      return { ok: false, error: String(error?.message || error).slice(0, 160) }
    })
  }

  async #sendTestNow() {
    const sent = await this.#sendRaw(TEST_TEXT)
    if (sent.ok) {
      this.#setLast('sent', 'test')
    } else {
      this.#setLast('failed', 'test', sent.error)
      if (this.#isContextFailure(sent)) this.#beginReactivation()
    }
    return sent
  }

  async sendTestNotification() {
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    if (!this.data.bot_token || !this.data.context_token) {
      throw new AppError('WECHAT_NOT_CONNECTED', '请先连接微信通知', 409)
    }
    if (this.live.state !== 'connected') {
      throw new AppError('WECHAT_NEED_ACTIVATION', '请先在微信里给 ClawBot 机器人发送任意一句话，激活通知会话。', 409)
    }
    return await this.#serial(() => this.#sendTestNow())
  }

  dispose() {
    this.disposed = true
    this.generation += 1
    try { this.abortCtl?.abort() } catch { /* ignore */ }
    this.#releaseCodeWaiter(null)
  }
}
