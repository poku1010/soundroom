import { submit, totals } from './audience.mjs'

const limit = 8192
const methods = ['GET', 'POST']

// A GitHub project page has a repository path, but its Origin has no path.
function validOrigin(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.hostname.includes('*') && url.origin === value
  } catch {
    return false
  }
}

// Check bytes as they arrive, including requests with no Content-Length.
async function readBatch(request) {
  if (Number(request.headers.get('Content-Length')) > limit) return { status: 413 }
  const reader = request.body?.getReader()
  if (!reader) return { status: 400 }
  const data = new Uint8Array(limit)
  let offset = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (offset + value.byteLength > limit) {
        await reader.cancel().catch(() => {})
        return { status: 413 }
      }
      data.set(value, offset)
      offset += value.byteLength
    }
    const body = new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, offset))
    return { items: JSON.parse(body) }
  } catch {
    return { status: 400 }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const headers = new Headers({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers'
    })
    const empty = status => new Response(null, { status, headers })
    if (url.pathname !== '/api/listens') return empty(404)
    if (!validOrigin(env.FRONTEND_ORIGIN)) return empty(503)
    const origin = request.headers.get('Origin')
    if (origin !== env.FRONTEND_ORIGIN) return empty(403)
    headers.set('Access-Control-Allow-Origin', origin)
    if (request.method === 'OPTIONS') {
      const method = request.headers.get('Access-Control-Request-Method')
      const names = request.headers.get('Access-Control-Request-Headers') || ''
      if (!methods.includes(method) ||
          names.split(',').some(name => name.trim() && name.trim().toLowerCase() !== 'content-type')) {
        return empty(403)
      }
      headers.set('Access-Control-Allow-Methods', methods.join(', '))
      headers.set('Access-Control-Allow-Headers', 'Content-Type')
      headers.set('Access-Control-Max-Age', '600')
      return empty(204)
    }
    if (!methods.includes(request.method)) {
      headers.set('Allow', 'GET, POST, OPTIONS')
      return empty(405)
    }
    if (!env.DB) return empty(503)
    try {
      if (request.method === 'GET') {
        const days = Number(url.searchParams.get('days') || 0)
        if (![0, 7, 30].includes(days)) return empty(400)
        const rows = await totals(env.DB, days)
        return Response.json({ days, rows }, { headers })
      }
      const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
      if (type !== 'application/json') return empty(415)
      const { items, status } = await readBatch(request)
      if (status) return empty(status)
      return empty(await submit(env.DB, items) ? 204 : 400)
    } catch {
      return empty(503)
    }
  }
}
