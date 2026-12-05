import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

function run(failure = false) {
  return spawnSync(process.execPath, [
    '--import', fileURLToPath(new URL('./fixtures/rls-transport.mjs', import.meta.url)),
    fileURLToPath(new URL('../scripts/test-rls.mjs', import.meta.url)),
  ], { encoding: 'utf8', timeout: 5000,
    env: { ...process.env, VITE_SUPABASE_URL: 'https://fixture.invalid',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
      STUDYFLOW_TEST_A_EMAIL: 'fixture-a@example.invalid', STUDYFLOW_TEST_A_PASSWORD: 'fake-password-A',
      STUDYFLOW_TEST_B_EMAIL: 'fixture-b@example.invalid', STUDYFLOW_TEST_B_PASSWORD: 'fake-password-B',
      RLS_MOCK_AUTH_FAILURE: failure ? '1' : '0' },
  })
}
function noSecrets(output) {
  for (const value of ['fixture-a@example.invalid', 'fixture-b@example.invalid',
    'fake-password-A', 'fake-password-B', 'fixture-token-A', 'fixture-token-B']) {
    assert.equal(output.includes(value), false)
  }
}

test('complete CLI runs all 28 checks, stages and cleanup through mocked HTTP', () => {
  const result = run()
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /PASS=28\/28, FAIL=0, очистка=PASS/)
  for (let stage = 1; stage <= 6; stage++) assert.ok(result.stdout.includes(`Этап ${stage}/6`))
  assert.equal((result.stdout.match(/RUN \[/g) ?? []).length, 28)
  noSecrets(result.stdout + result.stderr)
})

test('CLI reports rejected login clearly without echoing raw server error', () => {
  const result = run(true)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Не удалось войти в аккаунт A/)
  assert.match(result.stderr, /Проверьте email и пароль/)
  noSecrets(result.stdout + result.stderr)
})
