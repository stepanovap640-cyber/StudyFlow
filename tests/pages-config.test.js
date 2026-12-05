import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validatePagesEnvironment } from '../scripts/check-pages-env.mjs'

test('Pages accepts a publishable key and rejects missing or privileged configuration', () => {
  const valid = { VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture' }
  assert.doesNotThrow(() => validatePagesEnvironment(valid))
  assert.throws(() => validatePagesEnvironment({}), /VITE_SUPABASE_URL/)
  for (const key of ['', 'sb_secret_fixture', 'legacy-service-role-fixture']) {
    assert.throws(() => validatePagesEnvironment({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: key }), /Publishable/)
  }
  for (const url of ['http://example.supabase.co', 'https://user:pass@example.supabase.co',
    'https://example.supabase.co/?token=fixture']) {
    assert.throws(() => validatePagesEnvironment({ ...valid, VITE_SUPABASE_URL: url }), /HTTPS/)
  }
})
