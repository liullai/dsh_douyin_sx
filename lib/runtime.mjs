import { homedir } from 'node:os'
import { join } from 'node:path'
import { DouyinBrowser } from './douyin-browser.mjs'
import { AutoReplyEngine } from './engine.mjs'
import { AppError, Store } from './store.mjs'
import { WeChatNotifier } from './wechat.mjs'

function errorInfo(error) {
  return {
    code: error && typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? error.code : 'UNEXPECTED',
    detail: String(error?.detail || error?.message || error || '').slice(0, 300),
  }
}

export function defaultDataDir(env = process.env) {
  if (env.DOUYIN_DM_DATA_DIR) return env.DOUYIN_DM_DATA_DIR
  return join(env.DSH_HOME || join(homedir(), '.dsh'), 'douyin-dm')
}

/** The single application object behind both HTTP routes and background polling. */
export class PluginRuntime {
  constructor({ ctx, dataDir = defaultDataDir(), logger = console, browser = null, browserOptions = {}, wechat = null, wechatOptions = {} }) {
    this.ctx = ctx
    this.logger = logger
    this.dataDir = dataDir
    this.store = new Store(dataDir)
    // Older versions only marked existing unanswered tails as "seen" without
    // replying. If nothing was ever sent, drop those marks once so the new
    // "reply to every detected unanswered DM" behavior can answer them.
    try {
      const previousState = this.store.readState()
      if (previousState.logs.length === 0 && Object.keys(previousState.seen).length > 0) {
        this.store.clearSeen()
      }
    } catch { /* migration is best effort */ }
    this.disposed = false
    this.loginTimer = null
    this.loginChecking = false
    this.connectTask = null
    this.live = {
      loggedIn: false,
      nickname: '',
      connecting: false,
      error: null,
    }
    this.browser = browser || new DouyinBrowser({
      profileDir: join(dataDir, 'browser-profile'),
      onClosed: () => this._handleBrowserClosed(),
      ...browserOptions,
    })
    this.wechat = wechat || new WeChatNotifier({ dataDir, logger, ...wechatOptions })
    this.engine = new AutoReplyEngine({
      store: this.store,
      browser: this.browser,
      getServices: () => ({
        llm: this.ctx?.get?.('llm'),
        agentDefaultModel: this.ctx?.get?.('agentDefaultModel'),
      }),
      onLogin: state => this.applyLogin(state),
      onLead: lead => {
        if (this.store.readConfig().wechatNotify === false) return
        return this.wechat.notifyLead(lead)
      },
      logger,
    })
  }

  init() {
    if (this.disposed) return
    const config = this.store.readConfig()
    if (config.enabled) this.engine.wake(800)
    try {
      Promise.resolve(this.wechat.init?.()).catch(error => {
        this.logger?.warn?.('[douyin-dm] wechat init failed:', String(error?.message || error).slice(0, 160))
      })
    } catch { /* wechat is optional */ }
  }

  getConfig() {
    return this.store.readConfig()
  }

  status() {
    const config = this.store.readConfig()
    const state = this.store.readState()
    const engine = this.engine.getLive()
    const model = this.engine.getModelStatus()
    const ownError = this.live.error
    const errorCode = ownError?.code || engine.lastErrorCode || ''
    const errorDetail = ownError ? ownError.detail : engine.lastErrorDetail
    return {
      ok: true,
      config: {
        enabled: config.enabled,
        revision: config.revision,
        updatedAt: config.updatedAt,
        knowledgeChars: String(config.knowledge || '').trim().length,
        intervalSec: config.intervalSec,
        collectContacts: config.collectContacts !== false,
        wechatNotify: config.wechatNotify !== false,
      },
      connection: {
        loggedIn: this.live.loggedIn,
        nickname: this.live.nickname || '',
        browserOpen: this.browser.isOpen?.() === true,
        connecting: this.live.connecting,
      },
      engine: {
        running: engine.running,
        baselineReady: engine.baselineReady,
        lastCheckedAt: engine.lastCheckedAt,
        nextCheckAt: engine.nextCheckAt,
        lastTargets: engine.lastTargets,
        lastScanned: engine.lastScanned,
        lastScanErrors: engine.lastScanErrors,
        failures: engine.failures,
      },
      error: errorCode ? { code: errorCode, detail: errorDetail || '' } : null,
      model,
      lastReplyAt: state.lastReplyAt || 0,
      logs: state.logs.slice(-24).reverse(),
      leads: state.leads.slice().reverse(),
      wechat: this.wechat.getStatus?.() || null,
      dataDir: this.dataDir,
    }
  }

  applyLogin(state) {
    const next = Boolean(state?.loggedIn)
    const previous = this.live.loggedIn
    this.live.loggedIn = next
    this.live.nickname = next ? String(state?.nickname || '') : ''
    if (next) {
      this.live.error = null
      this.stopLoginWatch()
      if (!previous && this.store.readConfig().enabled && !this.engine.running) this.engine.wake(120)
    } else if (this.browser.isOpen?.()) {
      this.startLoginWatch()
    }
  }

  startLoginWatch() {
    if (this.loginTimer || this.disposed) return
    this.loginTimer = setInterval(() => { this._watchLogin().catch(() => {}) }, 2500)
    this.loginTimer.unref?.()
  }

  stopLoginWatch() {
    if (this.loginTimer) clearInterval(this.loginTimer)
    this.loginTimer = null
  }

  async _watchLogin() {
    if (this.disposed || this.loginChecking || this.engine.running) return
    this.loginChecking = true
    try {
      if (!this.browser.isOpen?.()) {
        this.stopLoginWatch()
        this.live.loggedIn = false
        this.live.nickname = ''
        return
      }
      const state = await this.browser.checkLogin()
      this.applyLogin(state)
    } catch {
      // Keep waiting; a navigation or transient DOM change is not a login result.
    } finally {
      this.loginChecking = false
    }
  }

  _handleBrowserClosed() {
    this.stopLoginWatch()
    this.live.loggedIn = false
    this.live.nickname = ''
  }

  /** Launch the browser in the background and return immediately. Progress is
   * visible through status(). The user completes login in the browser window. */
  connect() {
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    if (this.live.connecting) return { ok: true, connecting: true }
    this.live.connecting = true
    this.live.error = null
    this.connectTask = (async () => {
      try {
        const state = await this.browser.openHomeAndLogin()
        this.applyLogin(state)
        if (!state.loggedIn && this.browser.isOpen?.()) this.startLoginWatch()
      } catch (error) {
        this.live.error = errorInfo(error)
      } finally {
        this.live.connecting = false
      }
    })()
    return { ok: true, connecting: true }
  }

  updateConfig(patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new AppError('INVALID_INPUT', '设置格式不正确')
    }
    const before = this.store.readConfig()
    const enabledAfter = typeof patch.enabled === 'boolean' ? patch.enabled : before.enabled
    const knowledgeAfter = 'knowledge' in patch ? String(patch.knowledge ?? '').trim() : String(before.knowledge || '').trim()
    if (enabledAfter && !knowledgeAfter) {
      if (before.enabled) {
        throw new AppError('KB_REQUIRED_WHILE_ENABLED', '请先关闭自动回复，再清空企业资料', 409)
      }
      throw new AppError('KB_REQUIRED', '请先填写企业资料', 409)
    }
    if (patch.enabled === true && !before.enabled && !this.live.loggedIn) {
      throw new AppError('NOT_CONNECTED', '请先连接抖音', 409)
    }
    if (patch.enabled === true && !before.enabled && !this.engine.getModelStatus().available) {
      throw new AppError('AI_REQUIRED', '请先在 DSH 中配置可用的默认模型', 409)
    }
    const next = this.store.updateSettings(patch)
    if (next.enabled !== before.enabled) {
      if (next.enabled) {
        this.engine.resetBaseline()
        this.engine.wake(100)
      } else {
        this.engine.cancel()
      }
    } else if (next.enabled && next.intervalSec !== before.intervalSec) {
      this.engine.wake(100)
    }
    return next
  }

  async checkNow() {
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    if (!this.store.readConfig().enabled) return { ok: true, skipped: 'disabled' }
    return await this.engine.checkNow('manual')
  }

  previewReply(text) {
    return this.engine.previewReply(text)
  }

  async startWechatConnect() {
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    await this.wechat.startConnect()
    return this.status()
  }

  submitWechatVerifyCode(code) {
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    this.wechat.submitVerifyCode(code)
    return this.status()
  }

  async sendWechatTest() {
    if (this.disposed) throw new AppError('DISPOSED', '插件正在卸载', 503)
    const result = await this.wechat.sendTestNotification()
    return { result, status: this.status() }
  }

  async dispose() {
    this.disposed = true
    this.stopLoginWatch()
    this.engine.dispose()
    try { this.wechat.dispose?.() } catch { /* best effort */ }
    try { await this.browser.close?.() } catch { /* best effort on unload */ }
  }
}
