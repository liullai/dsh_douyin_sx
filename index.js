import { PluginRuntime } from './lib/runtime.mjs'
import { AppError } from './lib/store.mjs'

const API_PREFIX = '/api/douyin-dm'
const MAX_BODY_BYTES = 64 * 1024

export const inject = ['webServer']

function sendJson(res, status, payload) {
  const text = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': Buffer.byteLength(text),
  })
  res.end(text)
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new AppError('PAYLOAD_TOO_LARGE', '提交内容过大', 413)
    chunks.push(chunk)
  }
  if (!chunks.length) return {}
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new AppError('INVALID_INPUT', '请求内容不是有效的 JSON', 400)
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AppError('INVALID_INPUT', '请求内容格式不正确', 400)
  }
  return parsed
}

export function apply(ctx) {
  const runtime = new PluginRuntime({ ctx, logger: console })

  ctx.effect(() => {
    try {
      runtime.init()
    } catch (error) {
      console.warn('[douyin-dm] init failed:', String(error?.message || error))
    }
    return async () => {
      await runtime.dispose()
    }
  }, 'douyin-dm: polling lifecycle')

  const handle = async (req, res, url) => {
    const suffix = url.pathname.startsWith(API_PREFIX) ? url.pathname.slice(API_PREFIX.length) || '/' : '/'
    const method = String(req.method || 'GET').toUpperCase()

    if (method === 'GET' && suffix === '/status') {
      return sendJson(res, 200, runtime.status())
    }
    if (method === 'GET' && suffix === '/config') {
      return sendJson(res, 200, { ok: true, config: runtime.getConfig() })
    }
    if (method === 'POST' && suffix === '/config') {
      const body = await readBody(req)
      runtime.updateConfig(body)
      return sendJson(res, 200, { ok: true, config: runtime.getConfig(), status: runtime.status() })
    }
    if (method === 'POST' && suffix === '/connect') {
      const result = runtime.connect()
      return sendJson(res, 200, { ...result, status: runtime.status() })
    }
    if (method === 'POST' && suffix === '/check') {
      const result = await runtime.checkNow()
      return sendJson(res, 200, { ok: true, result, status: runtime.status() })
    }
    if (method === 'POST' && suffix === '/preview') {
      const body = await readBody(req)
      const result = await runtime.previewReply(body.text)
      return sendJson(res, 200, { ok: true, result })
    }
    if (method === 'POST' && suffix === '/wechat/connect') {
      const status = await runtime.startWechatConnect()
      return sendJson(res, 200, { ok: true, status })
    }
    if (method === 'POST' && suffix === '/wechat/verify-code') {
      const body = await readBody(req)
      const status = runtime.submitWechatVerifyCode(body.code)
      return sendJson(res, 200, { ok: true, status })
    }
    if (method === 'POST' && suffix === '/wechat/test') {
      const result = await runtime.sendWechatTest()
      return sendJson(res, 200, { ok: true, ...result })
    }
    if (['/status', '/config', '/connect', '/check', '/preview', '/wechat/connect', '/wechat/verify-code', '/wechat/test'].includes(suffix)) {
      return sendJson(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', error: '不支持的请求方法' })
    }
    return sendJson(res, 404, { ok: false, code: 'NOT_FOUND', error: '接口不存在' })
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    handler: async (req, res) => {
      try {
        const url = new URL(String(req.url || '/'), `http://${String(req.headers?.host || '127.0.0.1')}`)
        await handle(req, res, url)
      } catch (error) {
        if (res.headersSent) {
          try { res.end() } catch { /* connection already gone */ }
          return
        }
        if (error instanceof AppError) {
          sendJson(res, error.status, { ok: false, code: error.code, error: error.message, detail: error.detail || '' })
          return
        }
        console.warn('[douyin-dm] request failed:', String(error?.stack || error).slice(0, 1200))
        sendJson(res, 500, { ok: false, code: 'INTERNAL', error: '插件内部错误', detail: String(error?.message || error).slice(0, 300) })
      }
    },
  }), 'douyin-dm: /api/douyin-dm routes')
}
