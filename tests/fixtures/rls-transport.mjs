// Только для дочернего процесса smoke-теста: все ответы в памяти, без сети.
import assert from 'node:assert/strict'
import { database } from './rls-database.mjs'
const db = database()
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' },
})
globalThis.fetch = async (input, options) => {
  const url = new URL(input)
  assert.equal(url.origin, 'https://fixture.invalid')
  if (url.pathname === '/auth/v1/token') {
    const login = JSON.parse(options.body)
    if (process.env.RLS_MOCK_AUTH_FAILURE === '1') {
      return json({ code: 'invalid_credentials', message: `${login.email} ${login.password}` }, 400)
    }
    const actor = login.email === 'fixture-a@example.invalid' ? 'A' : 'B'
    return json({ access_token: `fixture-token-${actor}`, user: { id: db.users[actor] } })
  }
  if (url.pathname === '/auth/v1/logout') {
    assert.deepEqual([...db.records.values()], [db.original])
    return new Response(null, { status: 204 })
  }
  assert.equal(url.pathname, '/rest/v1/tasks')
  const auth = new Headers(options.headers).get('Authorization')
  const actor = auth?.endsWith('fixture-token-A') ? 'A'
    : auth?.endsWith('fixture-token-B') ? 'B' : 'anon'
  const result = await db.request({ actor, method: options.method,
    query: Object.fromEntries(url.searchParams), body: options.body ? JSON.parse(options.body) : undefined })
  return json(result.data ?? { code: result.code }, result.status)
}
