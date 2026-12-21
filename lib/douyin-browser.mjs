import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const DEFAULT_HOME_URL = 'https://www.douyin.com/jingxuan'
const DEFAULT_ORIGIN = 'https://www.douyin.com'

export class BrowserError extends Error {
  constructor(code, message, detail = '') {
    super(message)
    this.name = 'BrowserError'
    this.code = code
    this.detail = detail
  }
}

/** Find an installed Chromium browser. The persistent profile never touches
 * the user's everyday browser profile. */
export function findBrowserExecutable(env = process.env) {
  const explicit = String(env.DOUYIN_DM_BROWSER_PATH || '').trim()
  const candidates = []
  if (explicit) candidates.push(explicit)
  if (process.platform === 'win32') {
    const programFiles = env.ProgramFiles || 'C:\\Program Files'
    const programFilesX86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
    const local = env.LOCALAPPDATA || ''
    candidates.push(
      join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      local && join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      local && join(local, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    )
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    )
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge',
    )
  }
  return candidates.find(path => typeof path === 'string' && path.length > 0 && existsSync(path)) || ''
}

function normalizeMessageText(text) {
  return String(text ?? '').replace(/\s+/gu, '')
}

/** Runs in the page: collect visible private-message bubbles in visual order. */
function snapshotInPage() {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  const out = []
  const seen = new Set()
  const occurrences = new Map()
  const hash = value => {
    let result = 2166136261
    for (const character of value) result = Math.imul(result ^ character.codePointAt(0), 16777619) >>> 0
    return result.toString(16)
  }
  const avatarOf = element => {
    let current = element
    for (let depth = 0; depth < 10 && current; depth += 1) {
      if (typeof current.querySelectorAll === 'function') {
        for (const image of Array.from(current.querySelectorAll('img'))) {
          const source = image.currentSrc || image.src || ''
          const box = image.getBoundingClientRect()
          if (box.width >= 20 && box.width <= 90 && /(aweme-avatar|\/img\/|avatar)/i.test(source)) return source
        }
      }
      current = current.parentElement
    }
    return ''
  }
  const push = (id, direction, text, media, awemeId, kind = 'text', attachments = [], senderId = '', conversationId = '', avatar = '') => {
    if (id.startsWith('dom')) {
      const value = JSON.stringify([direction, text, media.map(url => {
        try { return new URL(url).origin + new URL(url).pathname } catch { return url }
      }), awemeId])
      const count = occurrences.get(value) || 0
      occurrences.set(value, count + 1)
      id = 'dom:' + hash(value) + ':' + count
    }
    const key = id + '|' + (text || '').slice(0, 24) + '|' + (awemeId || '')
    if (seen.has(key)) return
    seen.add(key)
    out.push({
      messageId: id,
      direction,
      text: String(text || '').slice(0, 2000),
      media: Array.isArray(media) ? media.slice(0, 8) : [],
      awemeId: awemeId || '',
      kind,
      attachments: Array.isArray(attachments) ? attachments.slice(0, 8) : [],
      senderId,
      conversationId,
      avatar,
      fromMe: direction === 'outbound',
      idSource: id.startsWith('dom:') ? 'dom' : 'platform',
    })
  }

  // Preferred path: explicit platform message ids, when the page provides them.
  for (const element of Array.from(document.querySelectorAll('[data-message-id],[data-msg-id]'))) {
    if (!visible(element)) continue
    const id = element.getAttribute('data-message-id') || element.getAttribute('data-msg-id')
    const self = element.getAttribute('data-is-self') || element.getAttribute('data-self')
    const senderId = element.getAttribute('data-sender-id') || element.getAttribute('data-from-user-id') || ''
    const selfId = document.querySelector('[data-current-user-id]')?.getAttribute('data-current-user-id') || ''
    const direction = senderId && selfId
      ? (senderId === selfId ? 'outbound' : 'inbound')
      : (element.getAttribute('data-direction')
        || ((self === 'true' || self === '1') ? 'outbound' : ((self === 'false' || self === '0') ? 'inbound' : 'unknown')))
    const card = element.querySelector('a[href*="/video/"]')
    const images = Array.from(element.querySelectorAll('img')).filter(image => !image.closest('[class*="avatar"],[class*="Avatar"]'))
    const kind = card ? 'video' : element.querySelector('[class*="Emoji"],[class*="emoji"]') ? 'sticker' : images.length ? 'image' : 'text'
    push(
      id,
      direction,
      (element.innerText || '').trim(),
      images.map(image => image.currentSrc || image.src),
      card ? ((card.href.match(/video\/(\d+)/) || [])[1] || '') : '',
      kind,
      images.map(image => ({ url: image.currentSrc || image.src, alt: image.alt || '', kind })),
      senderId,
      element.closest('[data-conversation-id]')?.getAttribute('data-conversation-id') || '',
      avatarOf(element),
    )
  }
  if (out.length) return out

  // Fallback: Douyin's current DM DOM has no stable message id. The bubble
  // classes below are the same ones used by the reference project.
  const selectors = [
    ['text', '[class*="MessageItemTextbubbleContent"]'],
    ['emoji', '[class*="MessageItemEmojiemojiBox"]'],
    ['share', '[class*="MessageItemShareAwemecontainer"]'],
    ['image', '[class*="MessageItemImage"]'],
  ]
  const rows = []
  for (const [kind, selector] of selectors) {
    for (const element of Array.from(document.querySelectorAll(selector))) {
      if (!visible(element)) continue
      const rect = element.getBoundingClientRect()
      if (rect.height < 10 || rect.height > 520) continue
      rows.push({ kind, element, rect })
    }
  }
  rows.sort((left, right) => left.rect.top - right.rect.top)
  const seenY = new Set()
  let index = 0
  for (const row of rows) {
    const yKey = Math.round(row.rect.top / 6) + ':' + row.kind
    if (seenY.has(yKey)) continue
    seenY.add(yKey)
    const link = row.element.querySelector('a[href*="/video/"]')
    const awemeId = link ? ((link.href.match(/video\/(\d+)/) || [])[1] || '') : ''
    let direction = 'unknown'
    try {
      if (row.element.closest('[class*="isFromMe"]')) direction = 'outbound'
      else if (row.element.closest('[class*="MessageItemText"], [class*="MessageItemEmoji"], [class*="MessageItemImage"], [class*="MessageItemShare"]')) direction = 'inbound'
    } catch {
      direction = 'unknown'
    }
    const images = Array.from(row.element.querySelectorAll('img'))
    const kind = row.kind === 'share' ? 'video' : row.kind === 'emoji' ? 'sticker' : row.kind
    push(
      'dom' + index + '-' + row.kind,
      direction,
      (row.element.innerText || '').trim(),
      images.map(image => image.currentSrc || image.src),
      awemeId,
      kind,
      images.map(image => ({ url: image.currentSrc || image.src, alt: image.alt || '', kind })),
      '',
      '',
      avatarOf(row.element),
    )
    index += 1
  }
  return out
}

function listConversationsInPage() {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  return Array.from(document.querySelectorAll('[data-e2e="conversation-item"]'))
    .filter(visible)
    .map(element => {
      const titleElement = element.querySelector('[class*="ConversationItemtitle"]') || element
      const title = (titleElement.innerText || '').split('\n')[0].trim()
      return {
        name: title,
        peerId: element.getAttribute('data-user-id') || element.getAttribute('data-peer-id') || '',
        conversationId: element.getAttribute('data-conversation-id') || '',
      }
    })
    .filter(item => item.name)
}

function findConversationInPage(target) {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  const normalize = value => String(value || '').replace(/\s+/g, '')
  const wanted = normalize(target.name)
  const hits = []
  for (const element of Array.from(document.querySelectorAll('[data-e2e="conversation-item"]'))) {
    if (!visible(element)) continue
    const titleElement = element.querySelector('[class*="ConversationItemtitle"]') || element
    const first = ((titleElement.innerText || '').split('\n')[0] || '')
    if (normalize(first) !== wanted) continue
    const peer = element.getAttribute('data-user-id') || element.getAttribute('data-peer-id') || ''
    const conversation = element.getAttribute('data-conversation-id') || ''
    if (target.peerId && peer && peer !== target.peerId) continue
    if (target.conversationId && conversation && conversation !== target.conversationId) continue
    hits.push(element)
  }
  return hits.length === 1 ? hits[0] : null
}

function visibleComposerInPage() {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  return Array.from(document.querySelectorAll('[contenteditable="true"],textarea[placeholder*="发送"],input[placeholder*="发送"]'))
    .some(element => visible(element) && !element.disabled)
}

function messagesUiHintInPage() {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  const hasConversation = Array.from(document.querySelectorAll('[data-e2e="conversation-item"]')).some(visible)
  return hasConversation || visibleComposerInPage()
}

function findEditorInPage(nickname) {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  const editors = Array.from(document.querySelectorAll('[contenteditable="true"],textarea[placeholder*="发送"],input[placeholder*="发送"]'))
    .filter(element => visible(element) && !element.disabled)
  if (editors.length === 1) return editors[0]
  const normalize = value => String(value || '').replace(/\s+/g, '')
  const wanted = normalize(nickname)
  const matches = editors.filter(editor => {
    let box = editor
    for (let depth = 0; depth < 9 && box.parentElement; depth += 1) {
      box = box.parentElement
      const names = box.querySelectorAll('header,[data-e2e*="chat-title"],[class*="title"],[class*="Title"],[class*="chatHeader"],[class*="chat-header"]')
      if (Array.from(names).some(node => {
        if (!visible(node) || node.closest('[data-e2e="conversation-item"]')) return false
        const text = node.innerText || ''
        return normalize(text) === wanted || normalize(text.split('\n')[0]) === wanted
      })) return true
    }
    return false
  })
  return matches.length === 1 ? matches[0] : null
}

/** Tell the caller whether a visible editor exists and whether a nearby chat
 * header confirms the requested nickname. Conversation-row titles are ignored,
 * because the list always contains the target even when another chat is open. */
function editorIdentityInPage(nickname) {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  const editors = Array.from(document.querySelectorAll('[contenteditable="true"],textarea[placeholder*="发送"],input[placeholder*="发送"]'))
    .filter(element => visible(element) && !element.disabled)
  if (!editors.length) return { editorFound: false, titleFound: false, titleMatched: false }
  const normalize = value => String(value || '').replace(/\s+/g, '')
  const wanted = normalize(nickname)
  let titleFound = false
  let titleMatched = false
  const seenNodes = new Set()
  for (const editor of editors) {
    let box = editor
    for (let depth = 0; depth < 9 && box.parentElement; depth += 1) {
      box = box.parentElement
      const names = box.querySelectorAll('header,[data-e2e*="chat-title"],[class*="title"],[class*="Title"],[class*="chatHeader"],[class*="chat-header"],[class*="ChatHeader"],[class*="ChatTitle"]')
      for (const node of names) {
        if (seenNodes.has(node) || !visible(node) || node.closest('[data-e2e="conversation-item"]')) continue
        seenNodes.add(node)
        const text = (node.innerText || '').trim()
        if (!text || text.length > 160) continue
        titleFound = true
        if (text.split('\n').map(normalize).filter(Boolean).includes(wanted)) titleMatched = true
      }
    }
  }
  return { editorFound: true, titleFound, titleMatched }
}

function readPageLoginHints() {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  let avatar = false
  let nickname = ''
  for (const selector of ['[data-e2e="user-avatar"]', 'header img[src*="aweme-avatar"]', 'header [class*="avatar"] img', 'img[aria-label="头像"]']) {
    for (const element of Array.from(document.querySelectorAll(selector))) {
      if (!visible(element)) continue
      avatar = true
      const image = element.tagName === 'IMG' ? element : element.querySelector('img')
      nickname = image?.getAttribute('alt') || element.getAttribute('alt') || ''
      break
    }
    if (avatar) break
  }
  const loginPrompt = Array.from(document.querySelectorAll('button,a,[role="button"]')).some(element => {
    return visible(element) && (element.innerText || '').trim() === '登录'
  })
  return { avatar, nickname, loginPrompt }
}

function digestMessages(messages) {
  return JSON.stringify((messages || []).map(message => [
    message.direction, message.kind, message.text, message.awemeId, message.messageId,
  ]))
}

export class DouyinBrowser {
  constructor(options = {}) {
    const homeUrl = options.homeUrl || DEFAULT_HOME_URL
    const url = new URL(homeUrl)
    this.homeUrl = url.href
    this.origin = url.origin
    this.profileDir = options.profileDir
    this.browserExecutable = options.browserExecutable || ''
    this.headless = options.headless === true
    this.launchOptions = options.launchOptions || {}
    this.onClosed = typeof options.onClosed === 'function' ? options.onClosed : null
    this.playwright = null
    this.context = null
    this.page = null
    this._messagesOpen = false
    this._pollsSinceOpen = 0
    this._currentConversationKey = null
    this._contextGone = false
    if (!this.profileDir) throw new Error('DouyinBrowser requires profileDir')
  }

  isOpen() {
    return Boolean(this.context && !this._contextGone)
  }

  async ensureStarted({ headless = this.headless } = {}) {
    if (this.context && !this._contextGone) return this.context
    if (this.playwright === null) {
      try {
        this.playwright = await import('playwright-core')
      } catch (error) {
        throw new BrowserError('BROWSER_DEPENDENCY_MISSING', 'playwright-core is not installed', String(error?.message || error))
      }
    }
    const executablePath = this.browserExecutable || findBrowserExecutable()
    if (!executablePath) throw new BrowserError('BROWSER_NOT_FOUND', 'Chrome or Edge was not found')
    mkdirSync(this.profileDir, { recursive: true })
    let context
    try {
      context = await this.playwright.chromium.launchPersistentContext(this.profileDir, {
        headless,
        executablePath,
        viewport: { width: 1280, height: 860 },
        locale: 'zh-CN',
        acceptDownloads: false,
        args: [
          '--disable-blink-features=AutomationControlled',
          '--no-first-run',
          '--no-default-browser-check',
          '--disable-features=Translate',
        ],
        ...this.launchOptions,
      })
    } catch (error) {
      throw new BrowserError('BROWSER_LAUNCH_FAILED', 'Unable to launch the browser profile', String(error?.message || error).slice(0, 300))
    }
    this.context = context
    this._contextGone = false
    this.headless = headless
    this._messagesOpen = false
    this._pollsSinceOpen = 0
    this._currentConversationKey = null
    context.setDefaultTimeout(15000)
    context.setDefaultNavigationTimeout(35000)
    context.on('close', () => {
      if (this.context !== context) return
      this._contextGone = true
      this.context = null
      this.page = null
      this._messagesOpen = false
      this._pollsSinceOpen = 0
      this._currentConversationKey = null
      this.onClosed?.()
    })
    this.page = context.pages().find(page => !page.isClosed()) || await context.newPage()
    return context
  }

  async ensurePage() {
    if (!this.context || this._contextGone) throw new BrowserError('BROWSER_NOT_OPEN', 'The browser is not open')
    if (this.page && !this.page.isClosed()) return this.page
    this.page = this.context.pages().find(page => !page.isClosed()) || await this.context.newPage()
    this._messagesOpen = false
    this._pollsSinceOpen = 0
    this._currentConversationKey = null
    return this.page
  }

  _onSite(page) {
    try {
      const here = new URL(page.url())
      const home = new URL(this.homeUrl)
      if (here.origin === home.origin) return true
      const host = here.hostname.toLowerCase()
      const homeHost = home.hostname.toLowerCase()
      return homeHost === 'douyin.com' || homeHost.endsWith('.douyin.com')
        ? host === 'douyin.com' || host.endsWith('.douyin.com')
        : false
    } catch {
      return false
    }
  }

  async _goto(page, url) {
    let lastError = null
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
        lastError = null
        break
      } catch (error) {
        lastError = error
        if (this._onSite(page)) {
          lastError = null
          break
        }
        await page.waitForTimeout(700)
      }
    }
    if (lastError) {
      try {
        await page.goto(url, { waitUntil: 'commit', timeout: 25000 })
        lastError = null
      } catch (error) {
        lastError = error
      }
    }
    if (lastError) {
      throw new BrowserError('LOGIN_NAVIGATION_FAILED', 'Unable to open the Douyin home page', String(lastError?.message || lastError).slice(0, 300))
    }
  }

  async ensureSitePage() {
    await this.ensureStarted()
    const page = await this.ensurePage()
    if (!this._onSite(page)) {
      await this._goto(page, this.homeUrl)
      this._messagesOpen = false
      this._currentConversationKey = null
      await page.waitForTimeout(1000)
    }
    return page
  }

  async checkLogin({ navigate = false } = {}) {
    await this.ensureStarted()
    const page = await this.ensurePage()
    if (navigate && !this._onSite(page)) await this._goto(page, this.homeUrl)
    let session = false
    try {
      const cookies = await this.context.cookies(this.origin)
      session = cookies.some(cookie => ['sessionid', 'sessionid_ss', 'sid_tt'].includes(cookie.name) && cookie.value)
    } catch {
      session = false
    }
    let hints = { avatar: false, nickname: '', loginPrompt: false }
    if (this._onSite(page)) {
      try { hints = await page.evaluate(readPageLoginHints) } catch { /* keep defaults */ }
    }
    let loggedIn = Boolean(session) || Boolean(hints.avatar)
    if (session && !hints.avatar && hints.loginPrompt) loggedIn = false
    return {
      loggedIn,
      nickname: hints.nickname || '',
      hasSessionCookie: Boolean(session),
      avatar: Boolean(hints.avatar),
      loginPrompt: Boolean(hints.loginPrompt),
    }
  }

  async _clickVisibleText(page, text) {
    const candidates = page.getByText(text, { exact: true })
    const count = Math.min(await candidates.count(), 12)
    for (let index = 0; index < count; index += 1) {
      const candidate = candidates.nth(index)
      try {
        if (!(await candidate.isVisible())) continue
        try { await candidate.click({ timeout: 3000 }) } catch { await candidate.evaluate(element => element.click()) }
        return true
      } catch {
        // Try the next visible occurrence.
      }
    }
    return false
  }

  /** Open the home page and, when logged out, try to bring up the login
   * dialog. The user completes QR / SMS login in this normal browser window. */
  async openHomeAndLogin() {
    await this.ensureStarted()
    const page = await this.ensurePage()
    await this._goto(page, this.homeUrl)
    this._messagesOpen = false
    this._currentConversationKey = null
    await page.waitForTimeout(1200)
    let state = await this.checkLogin({ navigate: false })
    if (state.loggedIn) return state
    let clicked = false
    try {
      const button = page.locator('[data-e2e="login-button"]').first()
      if (await button.count() && await button.isVisible()) {
        await button.click({ timeout: 3500 })
        clicked = true
      }
    } catch {
      clicked = false
    }
    if (!clicked) {
      try { clicked = await this._clickVisibleText(page, '登录') } catch { clicked = false }
    }
    await page.waitForTimeout(700)
    state = await this.checkLogin({ navigate: false })
    return { ...state, loginDialogRequested: clicked }
  }

  async _openMessagesPanel(page) {
    if (this._messagesOpen) return
    let clicked = false
    try {
      const entry = page.locator('[data-e2e="im-entry"]').first()
      if (await entry.count() && await entry.isVisible()) {
        try { await entry.click({ timeout: 5000, force: true }) } catch { await entry.evaluate(element => element.click()) }
        clicked = true
      }
    } catch {
      clicked = false
    }
    if (!clicked) {
      try {
        const clickedInPage = await page.evaluate(() => {
          const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
          const candidates = Array.from(document.querySelectorAll('a,button,[role="button"],div,li,span'))
            .filter(element => visible(element) && (element.innerText || '').trim() === '消息')
            .sort((left, right) => left.getElementsByTagName('*').length - right.getElementsByTagName('*').length)
          if (!candidates.length) return false
          candidates[0].click()
          return true
        })
        clicked = clickedInPage === true
      } catch {
        clicked = false
      }
    }
    if (!clicked) throw new BrowserError('MESSAGES_ENTRY_NOT_FOUND', 'The messages entry was not found')
    await page.waitForFunction(messagesUiHintInPage, null, { timeout: 8000 }).catch(() => {})
    await page.waitForTimeout(700)
    this._messagesOpen = true
    this._pollsSinceOpen = 0
    this._currentConversationKey = null
  }

  async scanConversations(page, { limit = 12 } = {}) {
    const activePage = page || await this.ensureSitePage()
    if (!this._onSite(activePage)) {
      await this._goto(activePage, this.homeUrl)
      this._messagesOpen = false
      this._pollsSinceOpen = 0
      this._currentConversationKey = null
      await activePage.waitForTimeout(700)
    }
    if (this._messagesOpen) {
      this._pollsSinceOpen += 1
      if (this._pollsSinceOpen >= 4) {
        // Pick up conversations that arrived while the panel stayed open and
        // start from a fresh inbox every few checks.
        await this._goto(activePage, this.homeUrl)
        await activePage.waitForTimeout(700)
        this._messagesOpen = false
        this._pollsSinceOpen = 0
        this._currentConversationKey = null
      } else {
        let stillOpen = false
        try { stillOpen = await activePage.evaluate(messagesUiHintInPage) } catch { stillOpen = false }
        if (!stillOpen) {
          this._messagesOpen = false
          this._currentConversationKey = null
        }
      }
    }
    await this._openMessagesPanel(activePage)
    const rows = await activePage.evaluate(listConversationsInPage)
    const seen = new Set()
    const out = []
    for (const row of rows) {
      const key = row.peerId ? `peer:${row.peerId}` : row.conversationId ? `conv:${row.conversationId}` : `name:${row.name}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ ...row, key })
      if (out.length >= limit) break
    }
    return out
  }

  async snapshot(page) {
    return await page.evaluate(snapshotInPage)
  }

  /** Click one conversation and confirm its header (or, when no header hint is
   * available, changed history after switching) before returning an editor.
   * This avoids replying in the previously open conversation on a failed click. */
  async openConversation(page, target) {
    if (!target?.key) throw new BrowserError('CONVERSATION_NOT_FOUND', 'Missing conversation key')
    if (!this._messagesOpen) await this._openMessagesPanel(page)
    const switching = this._currentConversationKey !== null && this._currentConversationKey !== target.key
    let beforeDigest = ''
    if (switching) {
      try { beforeDigest = digestMessages(await this.snapshot(page)) } catch { beforeDigest = '' }
    }
    const handle = await page.evaluateHandle(findConversationInPage, target)
    const row = handle.asElement()
    if (!row) {
      await handle.dispose().catch(() => {})
      throw new BrowserError('CONVERSATION_NOT_FOUND', 'The conversation is not available in the visible list')
    }
    try {
      try { await row.click({ timeout: 4000 }) } catch { await row.evaluate(element => element.click()) }
    } finally {
      await row.dispose().catch(() => {})
    }
    try {
      await page.waitForFunction(visibleComposerInPage, null, { timeout: 12000 })
    } catch {
      throw new BrowserError('NO_EDITOR', 'The message composer did not appear')
    }
    let titleConfirmed = false
    let digestChanged = false
    let identity = { editorFound: false, titleFound: false, titleMatched: false }
    for (let attempt = 0; attempt < 24; attempt += 1) {
      await page.waitForTimeout(250)
      try { identity = await page.evaluate(editorIdentityInPage, target.name) } catch { /* re-render in progress */ }
      if (identity.editorFound && identity.titleMatched) {
        titleConfirmed = true
        break
      }
      if (switching && beforeDigest && !digestChanged) {
        try {
          if (digestMessages(await this.snapshot(page)) !== beforeDigest) digestChanged = true
        } catch {
          // A transient re-render is expected while switching.
        }
      }
    }
    if (!titleConfirmed) {
      if (identity.titleFound) {
        this._currentConversationKey = null
        throw new BrowserError('CONVERSATION_SWITCH_UNCONFIRMED', 'The open conversation title does not match the target')
      }
      if (!(switching && beforeDigest && digestChanged && identity.editorFound)) {
        this._currentConversationKey = null
        throw new BrowserError('CONVERSATION_SWITCH_UNCONFIRMED', 'The open conversation could not be confirmed')
      }
    }
    await page.waitForTimeout(250)
    const editorHandle = await page.evaluateHandle(findEditorInPage, target.name)
    const editor = editorHandle.asElement()
    if (!editor) {
      await editorHandle.dispose().catch(() => {})
      this._currentConversationKey = null
      throw new BrowserError('NO_EDITOR', 'The message composer could not be identified')
    }
    this._currentConversationKey = target.key
    return { editor, page }
  }

  /** Type and submit one plain-text DM, then require a new outbound bubble
   * with exactly that text. On no receipt the caller must not retry blindly. */
  async sendText(page, editor, text, nickname = '') {
    const outgoing = String(text ?? '').replace(/\s+/gu, ' ').trim()
    if (!outgoing || outgoing.length > 500) throw new BrowserError('INVALID_REPLY', 'Reply text is empty or too long')
    const beforeIds = new Set((await this.snapshot(page)).map(message => message.messageId))
    try {
      let target = editor
      let attached = false
      try { attached = await target.evaluate(element => element.isConnected === true) } catch { attached = false }
      if (!attached && nickname) {
        const refreshed = await page.evaluateHandle(findEditorInPage, nickname)
        target = refreshed.asElement()
        if (!target) {
          await refreshed.dispose().catch(() => {})
          return { ok: false, error: 'SEND_UNCONFIRMED', detail: '消息输入框在生成回复期间消失了' }
        }
      }
      await target.click({ timeout: 4000 })
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.press('Backspace')
      await page.keyboard.type(outgoing, { delay: 12 })
      await page.waitForTimeout(150)
      await page.keyboard.press('Enter')
    } catch (error) {
      return { ok: false, error: 'SEND_UNCONFIRMED', detail: String(error?.message || error).slice(0, 200) }
    }
    const wanted = normalizeMessageText(outgoing)
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await page.waitForTimeout(400)
      let messages
      try { messages = await this.snapshot(page) } catch { continue }
      const match = messages.find(message => {
        return message.direction === 'outbound' && !beforeIds.has(message.messageId)
          && normalizeMessageText(message.text) === wanted
      })
      if (match) return { ok: true, messageId: match.messageId }
    }
    return { ok: false, error: 'SEND_UNCONFIRMED' }
  }

  async close() {
    const context = this.context
    this.context = null
    this.page = null
    this._messagesOpen = false
    this._currentConversationKey = null
    this._contextGone = true
    if (context) {
      try { await context.close() } catch { /* already closed */ }
    }
    if (this.playwright) {
      try { await this.playwright.chromium.stop?.() } catch { /* not a public method on every version */ }
    }
  }
}
