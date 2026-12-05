import { test } from 'node:test'
import assert from 'node:assert/strict'
import { auditIsolation } from '../scripts/rls-audit.mjs'

import { database } from './fixtures/rls-database.mjs'

test('isolation audit passes secure policies and cleans only its fixtures', async () => {
  const db = database()
  const result = await auditIsolation({ ...db, log: () => {} })
  assert.deepEqual(result.failures, [])
  assert.equal(result.passed, 28)
  assert.equal(result.cleanupPassed, true)
  assert.deepEqual([...db.records.values()], [db.original])
})

test('audit detects missing USING and preserves pre-existing tasks', async () => {
  const db = database({ using: false })
  const result = await auditIsolation({ ...db, log: () => {} })
  assert.ok(result.failures.some(label => label.includes('read cannot reveal')))
  assert.ok(result.failures.some(label => label.includes('DELETE of foreign')))
  assert.equal(result.cleanupPassed, true)
  assert.deepEqual([...db.records.values()], [db.original])
})

test('audit detects missing WITH CHECK and cleans spoofed/transferred tasks', async () => {
  const db = database({ withCheck: false })
  const result = await auditIsolation({ ...db, log: () => {} })
  assert.ok(result.failures.some(label => label.includes('INSERT with another')))
  assert.ok(result.failures.some(label => label.includes('changing own user_id')))
  assert.equal(result.cleanupPassed, true)
  assert.deepEqual([...db.records.values()], [db.original])
})

test('audit detects anonymous access', async () => {
  const db = database({ allowAnon: true })
  const result = await auditIsolation({ ...db, log: () => {} })
  assert.ok(result.failures.includes('Anon: read blocked'))
  assert.ok(result.failures.includes('Anon: DELETE blocked'))
  assert.deepEqual([...db.records.values()], [db.original])
})

test('network/server failure is not misreported as successful access denial', async () => {
  const db = database({ unavailable: true })
  const result = await auditIsolation({ ...db, log: () => {} })
  assert.ok(result.failures.length > 0)
  assert.equal(result.passed, 0)
  assert.equal(result.cleanupPassed, false)
  assert.deepEqual([...db.records.values()], [db.original])
})
