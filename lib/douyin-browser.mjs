import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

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
      const unreadNode = Array.from(element.querySelectorAll('[class*="unread" i],[aria-label*="未读"]')).find(node => {
        const box = node.getBoundingClientRect()
        return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden'
      })
      let unreadCount = 0
      if (unreadNode) {
        const digits = (unreadNode.innerText || '').match(/\d+/)
        unreadCount = digits ? Math.min(parseInt(digits[0], 10), 999) : 1
      }
      return {
        name: title,
        peerId: element.getAttribute('data-user-id') || element.getAttribute('data-peer-id') || '',
        conversationId: element.getAttribute('data-conversation-id') || '',
        unread: Boolean(unreadNode),
        unreadCount,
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

/** The message centre is a docked overlay that keeps BOTH the list view and
 * chat view mounted. Their boxes overlap, so getClientRects() alone cannot say
 * which one is on top. Probe elementFromPoint to identify the active title bar
 * ("消息" = list view, anything else = chat view) and return the back-arrow
 * centre for chat view. */
function activePanelStateInPage() {
  for (const bar of Array.from(document.querySelectorAll('[class*="StackLayoutStackTitleBartitleBar"]'))) {
    const box = bar.getBoundingClientRect()
    if (box.width < 20 || box.height < 20) continue
    const hit = document.elementFromPoint(Math.min(window.innerWidth - 2, box.x + box.width / 2), box.y + box.height / 2)
    if (!hit || !bar.contains(hit)) continue
    const title = (bar.innerText || '').trim()
    let back = null
    const left = bar.querySelector('[class*="TitleBarleftArea"]')
    if (left && left.querySelector('svg')) {
      const leftBox = left.getBoundingClientRect()
      if (leftBox.width > 0 && leftBox.height > 0) {
        back = { x: leftBox.x + leftBox.width / 2, y: leftBox.y + leftBox.height / 2 }
      }
    }
    // List title carries the total unread count when there are unread DMs,
    // e.g. "消息（2）". A chat view is the one with the back-arrow left area.
    // Detecting the arrow rather than only matching the title also handles a
    // contact who happens to be named "消息".
    return { state: back ? 'chat' : 'list', title, back }
  }
  return { state: 'closed', title: '', back: null }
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

/** Positive signals that the target conversation is really open. These are
 * deliberately permissive: a real Douyin header may include extra labels or
 * may not use a class name containing "title". The caller accepts any of
 * changed history, changed row state, a selected row marker, or a matching
 * header, so an unrelated title elsewhere on the page cannot block a reply. */
function chatSelectionSignalsInPage(target) {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  const editors = Array.from(document.querySelectorAll('[contenteditable="true"],textarea[placeholder*="发送"],input[placeholder*="发送"]'))
    .filter(element => visible(element) && !element.disabled)
  const normalize = value => String(value || '').replace(/\s+/g, '')
  const wanted = normalize(target && target.name)
  const editorFound = editors.length > 0

  let targetRowFound = false
  let selectedRowMatched = false
  let targetClassName = ''
  let targetAriaSelected = null
  let targetAriaCurrent = null
  if (wanted) {
    const rows = []
    for (const element of Array.from(document.querySelectorAll('[data-e2e="conversation-item"]'))) {
      if (!visible(element)) continue
      const titleElement = element.querySelector('[class*="ConversationItemtitle"]') || element
      const first = ((titleElement.innerText || '').split('\n')[0] || '')
      if (normalize(first) !== wanted) continue
      const peer = element.getAttribute('data-user-id') || element.getAttribute('data-peer-id') || ''
      const conversation = element.getAttribute('data-conversation-id') || ''
      if (target.peerId && peer && peer !== target.peerId) continue
      if (target.conversationId && conversation && conversation !== target.conversationId) continue
      rows.push(element)
    }
    if (rows.length === 1) {
      targetRowFound = true
      const row = rows[0]
      targetClassName = String(row.className || '')
      targetAriaSelected = row.getAttribute('aria-selected')
      targetAriaCurrent = row.getAttribute('aria-current')
      const markers = [row]
      try {
        markers.push(...Array.from(row.querySelectorAll('[aria-selected],[aria-current],[class*="active"],[class*="Active"],[class*="selected"],[class*="Selected"],[class*="current"],[class*="Current"]')).slice(0, 40))
      } catch { /* ignore */ }
      selectedRowMatched = markers.some(node => {
        if (!visible(node)) return false
        const ariaSelected = node.getAttribute('aria-selected')
        const ariaCurrent = node.getAttribute('aria-current')
        if (ariaSelected === 'true' || ariaCurrent === 'true' || ariaCurrent === 'page') return true
        const classes = String(node.className || '')
        return /(?:^|[\s_-])(active|selected|current|on)(?:$|[\s_-])/i.test(classes)
          || /(?:Item|item)(?:active|selected|current)/.test(classes)
      })
    }
  }

  let titleMatched = false
  if (wanted) {
    for (const node of Array.from(document.querySelectorAll('header,[data-e2e*="chat-title"],[class*="title"],[class*="Title"],[class*="chatHeader"],[class*="chat-header"],[class*="ChatHeader"],[class*="ChatTitle"]'))) {
      if (!visible(node) || node.closest('[data-e2e="conversation-item"]')) continue
      const text = (node.innerText || '').trim()
      if (!text || text.length > 240) continue
      if (text.split('\n').map(normalize).filter(Boolean).includes(wanted)) {
        titleMatched = true
        break
      }
    }
  }
  return {
    editorFound,
    targetRowFound,
    selectedRowMatched,
    targetClassName,
    targetAriaSelected,
    targetAriaCurrent,
    titleMatched,
  }
}

/** Serializable DOM anatomy written only when debugCapture is on. */
function collectInboxDiagnosticsInPage() {
  const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  const clip = (value, max = 160) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max)
  const className = element => typeof element.className === 'string' ? clip(element.className, 150) : ''
  const rectOf = element => {
    const box = element.getBoundingClientRect()
    return { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) }
  }
  const attrsOf = element => Array.from(element.attributes || [])
    .filter(attribute => /^data-|^aria-/.test(attribute.name))
    .slice(0, 16)
    .map(attribute => [attribute.name, clip(attribute.value, 100)])
  const rows = Array.from(document.querySelectorAll('[data-e2e="conversation-item"]'))
    .filter(visible)
    .slice(0, 25)
    .map(element => {
      const titleElement = element.querySelector('[class*="ConversationItemtitle"]') || element
      return {
        tag: element.tagName,
        className: className(element),
        attrs: attrsOf(element),
        rect: rectOf(element),
        titleClassName: className(titleElement),
        firstLine: clip((titleElement.innerText || '').split('\n')[0], 100),
        titleText: clip(titleElement.innerText, 140),
        rowTextHead: clip(element.innerText, 200),
      }
    })
  const editors = Array.from(document.querySelectorAll('[contenteditable="true"],textarea[placeholder*="发送"],input[placeholder*="发送"]'))
    .filter(visible)
    .slice(0, 6)
    .map(element => {
      let box = element
      const ancestors = []
      for (let depth = 0; depth < 8 && box; depth += 1) {
        const titles = []
        try {
          for (const node of Array.from(box.querySelectorAll('header,[data-e2e*="chat"],[class*="title"],[class*="Title"],[class*="chatHeader"],[class*="chat-header"]'))) {
            if (node === box || node.closest('[data-e2e="conversation-item"]') || !visible(node)) continue
            const text = clip(node.innerText, 100)
            if (!text) continue
            titles.push({ tag: node.tagName, className: className(node), text })
            if (titles.length >= 12) break
          }
        } catch { /* ignore */ }
        ancestors.push({ tag: box.tagName, className: className(box), titles })
        box = box.parentElement
      }
      return {
        tag: element.tagName,
        className: className(element),
        placeholder: clip(element.getAttribute('placeholder'), 80),
        attrs: attrsOf(element),
        rect: rectOf(element),
        ancestors,
      }
    })
  const titles = Array.from(document.querySelectorAll('header,[data-e2e*="chat"],[class*="title"],[class*="Title"],[class*="chatHeader"],[class*="chat-header"]'))
    .filter(visible)
    .slice(0, 150)
    .map(element => ({
      tag: element.tagName,
      className: className(element),
      text: clip(element.innerText, 120),
      inConversationItem: Boolean(element.closest('[data-e2e="conversation-item"]')),
      rect: rectOf(element),
    }))
  const selectedLike = Array.from(document.querySelectorAll('[aria-selected="true"],[aria-current="true"],[aria-current="page"]'))
    .filter(visible)
    .slice(0, 30)
    .map(element => ({
      tag: element.tagName,
      className: className(element),
      attrs: attrsOf(element),
      text: clip(element.innerText, 100),
      inConversationItem: Boolean(element.closest('[data-e2e="conversation-item"]')),
    }))
  return {
    url: location.href,
    pageTitle: document.title,
    viewport: { width: innerWidth, height: innerHeight },
    rows,
    editors,
    titles,
    selectedLike,
    bodyTextHead: clip(document.body.innerText, 400),
  }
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
    this.debugDir = join(dirname(this.profileDir), 'debug')
    this.debugCapture = options.debugCapture === true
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

  async _messagesView(page) {
    try {
      const view = await page.evaluate(activePanelStateInPage)
      if (view.state !== 'closed') return view
      // The local fixture / older page markup has no docked-overlay title bar.
      // If its message UI is present, preserve the legacy list-first behavior.
      if (await page.evaluate(messagesUiHintInPage).catch(() => false)) return { state: 'list', title: '', back: null }
      return view
    } catch {
      return { state: 'closed', title: '', back: null }
    }
  }

  async _clickMessagesEntry(page) {
    try {
      const entry = page.locator('[data-e2e="im-entry"]').first()
      if (await entry.count() && await entry.isVisible()) {
        try { await entry.click({ timeout: 3000, force: true }) } catch { await entry.evaluate(element => element.click()) }
        return true
      }
    } catch { /* try the visible text labels below */ }
    try {
      const candidates = page.getByText('消息', { exact: true })
      const count = Math.min(await candidates.count(), 8)
      const viewport = page.viewportSize() || { height: 900 }
      for (let index = 0; index < count; index += 1) {
        const candidate = candidates.nth(index)
        try {
          if (!(await candidate.isVisible())) continue
          const box = await candidate.boundingBox()
          if (!box || box.width < 1 || box.height < 1 || box.top >= Math.min(220, viewport.height * 0.4)) continue
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
          return true
        } catch { /* try the next visible label */ }
      }
    } catch { /* try a raw DOM lookup below */ }
    let handle
    try {
      handle = await page.evaluateHandle(() => {
        const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
        const candidates = Array.from(document.querySelectorAll('p,span,a,button,[role="button"],div,li,ul'))
          .filter(element => visible(element) && (element.innerText || '').trim() === '消息')
          .filter(element => {
            const box = element.getBoundingClientRect()
            return box.width > 0 && box.height > 0 && box.top < Math.min(220, innerHeight * 0.4)
          })
          .sort((left, right) => left.getElementsByTagName('*').length - right.getElementsByTagName('*').length)
        return candidates[0] || null
      })
      const candidate = handle.asElement()
      const box = candidate ? await candidate.boundingBox() : null
      if (box && box.width > 0 && box.height > 0) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        return true
      }
    } catch { /* not found */ } finally {
      await handle?.dispose().catch(() => {})
    }
    return false
  }

  /** Return from the chat view to the conversation list via the overlay's
   * back-arrow. Clicking a list row while the chat view is on top silently hits
   * the chat overlay instead, so this step is required before every switch. */
  async _showConversationList(page) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const view = await this._messagesView(page)
      if (view.state === 'list' || view.state === 'closed') return view
      if (view.state === 'chat' && view.back) {
        await page.mouse.click(view.back.x, view.back.y)
        for (let wait = 0; wait < 16; wait += 1) {
          await page.waitForTimeout(250)
          const next = await this._messagesView(page)
          if (next.state === 'list') return next
        }
      } else {
        await page.waitForTimeout(250)
      }
    }
    return await this._messagesView(page)
  }

  async _openMessagesPanel(page) {
    if (this._messagesOpen) return
    const context = page.context()
    const beforePages = new Set(context.pages())
    let view = await this._messagesView(page)
    if (view.state === 'closed') {
      let opened = false
      for (let clickAttempt = 0; clickAttempt < 3 && !opened; clickAttempt += 1) {
        // The home feed can finish rendering its header a few seconds after the
        // browser launches. Wait for the 「消息」 entry instead of reporting a
        // missing entry on the first paint.
        let clicked = false
        for (let findAttempt = 0; findAttempt < 16 && !clicked; findAttempt += 1) {
          clicked = await this._clickMessagesEntry(page)
          if (!clicked) await page.waitForTimeout(500)
        }
        if (!clicked) {
          if (this.debugCapture) await this._captureInboxDebug(page, { failure: 'MESSAGES_ENTRY_NOT_FOUND' })
          throw new BrowserError('MESSAGES_ENTRY_NOT_FOUND', 'The messages entry was not found')
        }
        for (let wait = 0; wait < 24 && !opened; wait += 1) {
          await page.waitForTimeout(250)
          view = await this._messagesView(page)
          if (view.state !== 'closed') { opened = true; break }
          for (const candidate of context.pages()) {
            if (candidate === page || candidate.isClosed() || beforePages.has(candidate)) continue
            const candidateView = await this._messagesView(candidate)
            if (candidateView.state !== 'closed') {
              page = candidate
              await page.bringToFront().catch(() => {})
              this.page = page
              view = candidateView
              opened = true
              break
            }
          }
        }
      }
      if (!opened) {
        if (this.debugCapture) await this._captureInboxDebug(page, { failure: 'MESSAGES_PANEL_NOT_OPEN' })
        throw new BrowserError('MESSAGES_ENTRY_NOT_FOUND', 'The messages panel did not open')
      }
    }
    const listView = await this._showConversationList(page)
    this.page = page
    this._messagesOpen = true
    this._pollsSinceOpen = 0
    this._currentConversationKey = null
    if (listView.state === 'closed') {
      if (this.debugCapture) await this._captureInboxDebug(page, { failure: 'MESSAGES_PANEL_NOT_OPEN' })
      throw new BrowserError('MESSAGES_ENTRY_NOT_FOUND', 'The messages panel did not stay open')
    }
  }

  async _captureInboxDebug(page, extra = {}) {
    if (!this.debugCapture) return
    try {
      const diagnostics = await page.evaluate(collectInboxDiagnosticsInPage)
      if (extra.target) {
        try { diagnostics.targetSignals = await page.evaluate(chatSelectionSignalsInPage, extra.target) } catch { /* diagnostic only */ }
      }
      mkdirSync(this.debugDir, { recursive: true })
      writeFileSync(join(this.debugDir, 'inbox.json'), JSON.stringify({
        at: new Date().toISOString(),
        ...diagnostics,
        pages: this.context ? this.context.pages().map(candidate => ({
          url: candidate.url(),
          closed: candidate.isClosed(),
        })) : [],
        extra,
      }, null, 2), 'utf8')
      await page.screenshot({ path: join(this.debugDir, 'inbox.png'), timeout: 10000 }).catch(() => {})
    } catch { /* diagnostics must never break polling */ }
  }

  async scanConversations(page, { limit = 12 } = {}) {
    let activePage = page || await this.ensureSitePage()
    if (!this._onSite(activePage)) {
      await this._goto(activePage, this.homeUrl)
      this._messagesOpen = false
      this._pollsSinceOpen = 0
      this._currentConversationKey = null
      await activePage.waitForTimeout(700)
    }
    if (this._messagesOpen) {
      let stillOpen = false
      try { stillOpen = await activePage.evaluate(messagesUiHintInPage) } catch { stillOpen = false }
      if (!stillOpen) {
        this._messagesOpen = false
        this._currentConversationKey = null
      }
    }
    await this._openMessagesPanel(activePage)
    if (this.page && !this.page.isClosed() && this.page !== activePage) activePage = this.page
    const listView = await this._showConversationList(activePage)
    if (listView.state !== 'list') {
      if (this.debugCapture) await this._captureInboxDebug(activePage, { failure: 'CONVERSATION_LIST_UNAVAILABLE', view: listView })
      throw new BrowserError('CONVERSATION_SWITCH_UNCONFIRMED', 'The conversation list could not be shown')
    }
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
    if (this.debugCapture) await this._captureInboxDebug(activePage, { targets: out })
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
    if (this.page && !this.page.isClosed() && this.page !== page) page = this.page
    if (!this._messagesOpen) await this._openMessagesPanel(page)
    if (this.page && !this.page.isClosed() && this.page !== page) page = this.page
    const normalize = value => String(value || '').replace(/\s+/g, '')
    const currentView = await this._messagesView(page)
    const sameAsCurrent = this._currentConversationKey === target.key
      && currentView.state === 'chat' && normalize(currentView.title) === normalize(target.name)
    if (!sameAsCurrent) {
      const listView = await this._showConversationList(page)
      if (listView.state !== 'list') {
        if (this.debugCapture) await this._captureInboxDebug(page, { target, failure: 'CONVERSATION_LIST_UNAVAILABLE', view: listView })
        this._currentConversationKey = null
        throw new BrowserError('CONVERSATION_SWITCH_UNCONFIRMED', 'The conversation list could not be shown')
      }
    }
    let beforeDigest = ''
    try { beforeDigest = digestMessages(await this.snapshot(page)) } catch { beforeDigest = '' }
    let beforeRowState = null
    const clickInfo = { method: 'none', error: '' }
    if (!sameAsCurrent) {
      const handle = await page.evaluateHandle(findConversationInPage, target)
      const row = handle.asElement()
      if (!row) {
        await handle.dispose().catch(() => {})
        if (this.debugCapture) await this._captureInboxDebug(page, { target, failure: 'CONVERSATION_NOT_FOUND' })
        throw new BrowserError('CONVERSATION_NOT_FOUND', 'The conversation is not available in the visible list')
      }
      try {
        beforeRowState = await row.evaluate(element => ({
          className: String(element.className || ''),
          ariaSelected: element.getAttribute('aria-selected'),
          ariaCurrent: element.getAttribute('aria-current'),
        }))
        await row.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest' })).catch(() => {})
        await page.waitForTimeout(150)
        const box = await row.boundingBox()
        if (box && box.width > 0 && box.height > 0) {
          // Real pointer click at the row's centre. Some React list rows ignore
          // programmatic el.click(); while the chat view is on top the pointer
          // would hit the chat overlay instead, so we returned to list above.
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
          clickInfo.method = 'mouse'
        } else {
          await row.click({ timeout: 2500 })
          clickInfo.method = 'locator'
        }
      } catch (error) {
        clickInfo.error = String(error?.message || error).slice(0, 160)
        try {
          await row.evaluate(element => element.click())
          clickInfo.method = 'dom-click'
        } catch (fallbackError) {
          clickInfo.error += ' | ' + String(fallbackError?.message || fallbackError).slice(0, 120)
        }
      } finally {
        await row.dispose().catch(() => {})
      }
    }
    try {
      await page.waitForFunction(visibleComposerInPage, null, { timeout: 12000 })
    } catch {
      if (this.debugCapture) await this._captureInboxDebug(page, { target, failure: 'NO_EDITOR' })
      throw new BrowserError('NO_EDITOR', 'The message composer did not appear')
    }

    // A switch is confirmed by any positive signal. On real Douyin, clicking a
    // row can change its class/aria state, while message history changes once
    // the conversation loads. A matching header is allowed too, but an
    // unrelated title elsewhere on the page must never block confirmation.
    let confirmed = false
    let digestChanged = false
    let rowStateChanged = false
    let activeViewMatched = false
    let viewNow = currentView
    let signals = {
      editorFound: false, targetRowFound: false, selectedRowMatched: false,
      targetClassName: '', targetAriaSelected: null, targetAriaCurrent: null, titleMatched: false,
    }
    for (let attempt = 0; attempt < 24; attempt += 1) {
      await page.waitForTimeout(250)
      try { signals = await page.evaluate(chatSelectionSignalsInPage, target) } catch { /* re-render in progress */ }
      if (!digestChanged) {
        try { if (digestMessages(await this.snapshot(page)) !== beforeDigest) digestChanged = true } catch { /* transient */ }
      }
      if (beforeRowState && signals.targetRowFound) {
        rowStateChanged = signals.targetClassName !== beforeRowState.className
          || signals.targetAriaSelected !== beforeRowState.ariaSelected
          || signals.targetAriaCurrent !== beforeRowState.ariaCurrent
      }
      try { viewNow = await this._messagesView(page) } catch { /* transient */ }
      activeViewMatched = viewNow.state === 'chat' && normalize(viewNow.title) === normalize(target.name)
      if (signals.editorFound && (sameAsCurrent || digestChanged || rowStateChanged || signals.selectedRowMatched || signals.titleMatched || activeViewMatched)) {
        confirmed = true
        break
      }
    }
    if (!confirmed) {
      const detail = { digestChanged, rowStateChanged, sameAsCurrent, signals, clickInfo, activeViewMatched, activeView: viewNow }
      if (this.debugCapture) {
        await this._captureInboxDebug(page, { target, failure: 'CONVERSATION_SWITCH_UNCONFIRMED', ...detail })
      }
      this._currentConversationKey = null
      throw new BrowserError('CONVERSATION_SWITCH_UNCONFIRMED', 'The open conversation could not be confirmed', JSON.stringify(detail).slice(0, 300))
    }
    await page.waitForTimeout(250)
    const editorHandle = await page.evaluateHandle(findEditorInPage, target.name)
    const editor = editorHandle.asElement()
    if (!editor) {
      await editorHandle.dispose().catch(() => {})
      if (this.debugCapture) await this._captureInboxDebug(page, { target, failure: 'NO_EDITOR_IDENTIFIED' })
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
