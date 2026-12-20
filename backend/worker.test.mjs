import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import worker from './worker.mjs'

const origin = 'https://music-test.github.io'
const api = 'https://example.workers.dev/api/listens'
const today = Math.floor((Date.now() + 28800000) / 86400000)
const play = (n, attrs = {}) => ({
  token: n.toString(16).padStart(32, '0'), rev: 1, day: today, origin: 'manual',
  heard: 10000, state: 'end', replay: false, url: 'audio/nn01.m4a', ...attrs
})

function app(t, override) {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  sql.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'))
  const DB = {
    prepare(query) {
      const stmt = sql.prepare(query)
      return { bind: (...values) => ({ all: () => ({ results: stmt.all(...values) }) }) }
    },
    batch(statements) {
      sql.exec('BEGIN')
      try {
        const result = statements.map(stmt => stmt.all())
        sql.exec('COMMIT')
        return result
      } catch (error) {
        sql.exec('ROLLBACK')
        throw error
      }
    }
  }
  const env = { DB, FRONTEND_ORIGIN: origin, ...override }
  const send = (method, body, extra = {}, url = api) => {
    const headers = { Origin: origin, 'Content-Type': 'application/json', ...extra }
    if (headers.Origin === undefined) delete headers.Origin
    const request = new Request(url, { method, headers, body })
    return worker.fetch(request, env)
  }
  const post = (items, extra) => send('POST', JSON.stringify(items), extra)
  const get = days => send('GET', undefined, {}, api + '?days=' + days)
  const rows = async (days = 0) => (await (await get(days)).json()).rows
  return { send, post, get, rows }
}

test('CORS allows the configured Pages host with a JSON request, without cookies', async t => {
  const { send, post, get } = app(t)
  const options = await send('OPTIONS', undefined, {
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type'
  })
  assert.equal(options.status, 204)
  assert.equal(options.headers.get('access-control-allow-methods'), 'GET, POST')
  assert.equal(options.headers.get('access-control-allow-headers'), 'Content-Type')
  const accepted = await post([play(1)], { 'Sec-Fetch-Site': 'cross-site' })
  assert.equal(accepted.status, 204)
  const summary = await get(7)
  assert.equal(summary.status, 200)
  for (const res of [options, accepted, summary]) {
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin)
    assert.equal(res.headers.get('Access-Control-Allow-Credentials'), null)
    assert.equal(res.headers.get('Set-Cookie'), null)
    assert.equal(res.headers.get('Cache-Control'), 'no-store')
  }
})

test('all methods reject unauthorized Origins and the database stays empty', async t => {
  const { send, rows } = app(t)
  for (const Origin of [undefined, 'null', 'http://music-test.github.io', origin + '.example.org', origin + '/repo']) {
    for (const method of ['GET', 'POST', 'OPTIONS']) {
      const res = await send(method, method === 'POST' ? JSON.stringify([play(1)]) : undefined, {
        Origin, 'Access-Control-Request-Method': 'POST'
      })
      assert.equal(res.status, 403)
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), null)
    }
  }
  assert.deepEqual(await rows(), [])
})

test('bad CORS configuration, unsupported method and unfamiliar path fail closed', async t => {
  for (const FRONTEND_ORIGIN of [undefined, '*', 'https://*.github.io', origin + '/', origin + '/repo', 'http://example.org']) {
    assert.equal((await app(t, { FRONTEND_ORIGIN }).post([play(1)])).status, 503)
  }
  const { send } = app(t)
  assert.equal((await send('DELETE')).status, 405)
  assert.equal((await send('GET', undefined, {}, api + '/raw')).status, 404)
  assert.equal((await send('OPTIONS', undefined, { 'Access-Control-Request-Method': 'PUT' })).status, 403)
  assert.equal((await send('OPTIONS', undefined, {
    'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,authorization'
  })).status, 403)
})

test('invalid requests cannot partially write a batch', async t => {
  const { send, post, get, rows } = app(t)
  for (const bad of [[], Array(17).fill(play(1)), [play(1), play(2, { url: 'audio/door-1.m4a' })],
    [play(1, { day: today - 30 })], [play(1, { heard: 10001 })], [play(1, { origin: 'loop' })]]) {
    assert.equal((await post(bad)).status, 400)
  }
  assert.equal((await send('POST', '{')).status, 400)
  assert.equal((await post([play(1)], { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post([play(1)], { 'Content-Length': '8193' })).status, 413)
  assert.equal((await send('POST', '歌'.repeat(2731))).status, 413)
  assert.equal((await get(14)).status, 400)
  assert.deepEqual(await rows(), [])
})

test('retries, revisions and resume count once, completion requires natural end and 90% coverage', async t => {
  const { post, rows } = app(t)
  const pause = play(1, { state: 'pause', heard: 9000 })
  await post([pause, pause])
  assert.equal((await rows())[0].done, 0)
  await post([play(1, { rev: 2, heard: 9000 }), pause, play(1, { rev: 3 })])
  await post([play(2, { heard: 8999, replay: true })])
  assert.deepEqual(await rows(), [{ song: 'nn01', origin: 1, n: 2, amount: 17999, done: 1, fast: 0,
    replay: 1, ten: 2, quarter: 2, half: 2, threeq: 2, almost: 1 }])
})

test('date filters, manual and automatic playback, skips and excluded interruptions', async t => {
  const { post, rows } = app(t)
  await post([play(1, { origin: 'auto', heard: 50, state: 'skip' }), play(2, { day: today - 10 }),
    play(3, { state: 'error' }), play(4, { state: 'open' })])
  const week = await rows(7)
  assert.equal(week.length, 1)
  assert.equal(week[0].origin, 0)
  assert.equal(week[0].fast, 1)
  assert.equal(week[0].done, 0)
  assert.equal((await rows(30)).length, 2)
})

test('unavailable D1 fails safely without exposing details', async t => {
  for (const DB of [undefined, { prepare() { throw new Error('internal error') } }]) {
    const { post, get } = app(t, { DB })
    for (const res of [await post([play(1)]), await get(0)]) {
      assert.equal(res.status, 503)
      assert.equal(await res.text(), '')
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin)
    }
  }
})
