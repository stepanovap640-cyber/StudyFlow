import { test } from 'node:test'
import assert from 'node:assert/strict'
import { smokeApi, newSmokeTask, cleanupSmokeTask, smokeConfig } from '../smoke/support.mjs'

const config = { supabaseURL: 'https://example.supabase.co', key: 'sb_publishable_fixture',
  email: 'fixture@example.invalid', password: 'fake-smoke-password' }

test('smoke cleanup is scoped to exact marker and owner, preserving existing tasks', async () => {
  const task = newSmokeTask()
  const existing = { id: 'existing', user_id: 'owner', title: 'User task', subject: 'History' }
  const rows = [structuredClone(existing), { ...task, id: 'fixture', user_id: 'owner' },
    { ...task, id: 'other-owner', user_id: 'another-owner' }]
  const fetchImpl = async (input, options) => {
    const url = new URL(input)
    if (url.pathname === '/auth/v1/token') return Response.json({ access_token: 'fixture-token', user: { id: 'owner' } })
    assert.equal(url.searchParams.get('user_id'), 'eq.owner')
    assert.equal(url.searchParams.get('title'), `eq.${task.title}`)
    assert.equal(url.searchParams.get('subject'), `eq.${task.subject}`)
    const matches = rows.filter(row => row.user_id === 'owner' && row.title === task.title && row.subject === task.subject)
    if (options.method === 'DELETE') for (const row of matches) rows.splice(rows.indexOf(row), 1)
    return Response.json(matches)
  }
  const api = await smokeApi(config, fetchImpl)
  await cleanupSmokeTask(api, task)
  assert.deepEqual(rows[0], existing)
  assert.equal(rows.length, 2)
  assert.equal(rows[1].user_id, 'another-owner')
  await assert.rejects(api.remove({ title: 'User task', subject: 'History' }), /недопустимая область/)
})

test('cleanup retries after a failure and rejects unconfirmed deletion', async () => {
  let attempts = 0
  await cleanupSmokeTask({ remove: async () => { if (++attempts === 1) throw Error() },
    isAbsent: async () => true }, newSmokeTask(), { pause: async () => {} })
  assert.equal(attempts, 2)
  attempts = 0
  await assert.rejects(cleanupSmokeTask({ remove: async () => { attempts++ },
    isAbsent: async () => false }, newSmokeTask(), { pause: async () => {} }), /Очистка не подтверждена/)
  assert.equal(attempts, 3)
})

test('smoke refuses missing credentials instead of embedding defaults', async () => {
  await assert.rejects(smokeConfig({}), /SMOKE_TEST_EMAIL и SMOKE_TEST_PASSWORD/)
})
