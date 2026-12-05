import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough, Writable } from 'node:stream'
import { requestJson, loginWithPassword } from '../scripts/rls-http.mjs'
import { readPassword, readEmail, SafeAuditError } from '../scripts/rls-terminal.mjs'

function terminal() {
  const input = new PassThrough()
  input.isTTY = true
  input.isRaw = false
  input.setRawMode = mode => { input.isRaw = mode }
  let captured = ''
  const output = new Writable({ write(chunk, _encoding, done) { captured += chunk.toString(); done() } })
  output.isTTY = true
  output.columns = 80
  return { input, output, text: () => captured }
}

test('terminal asks both accounts sequentially and never echoes passwords', async () => {
  const io = terminal()
  for (const actor of ['A', 'B']) {
    const email = readEmail(`Email аккаунта ${actor}: `, io.input, io.output)
    io.input.write(`fixture-${actor}@example.invalid\r`)
    assert.equal(await email, `fixture-${actor}@example.invalid`)
    const password = readPassword(`Пароль аккаунта ${actor}: `, io.input, io.output)
    io.input.write(`fake-password-${actor}\r`)
    assert.equal(await password, `fake-password-${actor}`)
    assert.equal(io.input.isRaw, false)
    assert.equal(io.input.listenerCount('keypress'), 0)
    assert.ok(!io.text().includes(`fake-password-${actor}`))
  }
  assert.ok(io.text().includes('Email аккаунта B:'))
  assert.ok(io.text().includes('Пароль аккаунта B:'))
})

test('password backspace and cancellation restore terminal without revealing input', async () => {
  const io = terminal()
  const edited = readPassword('Password: ', io.input, io.output)
  io.input.write('abcx\u007f\r')
  assert.equal(await edited, 'abc')
  const cancelled = readPassword('Password again: ', io.input, io.output)
  io.input.write('hidden\u0003')
  await assert.rejects(cancelled, error => error instanceof SafeAuditError && error.message === 'Ввод отменён.')
  assert.equal(io.input.isRaw, false)
  assert.equal(io.input.listenerCount('keypress'), 0)
  assert.ok(!io.text().includes('hidden'))
})

test('timeout bounds a stalled connection and aborts its signal', async () => {
  let signal
  await assert.rejects(requestJson('https://example.invalid', {}, {
    timeoutMs: 20,
    fetchImpl: (_url, options) => { signal = options.signal; return new Promise(() => {}) },
  }), error => error instanceof SafeAuditError && error.message.includes('Сервер не ответил'))
  assert.equal(signal.aborted, true)
})

test('timeout covers stalled response body after headers arrived', async () => {
  await assert.rejects(requestJson('https://example.invalid', {}, {
    timeoutMs: 20, fetchImpl: async () => ({ status: 200, text: () => new Promise(() => {}) }),
  }), error => error instanceof SafeAuditError && error.message.includes('Сервер не ответил'))
})

test('network and malformed response errors do not expose raw details', async () => {
  await assert.rejects(requestJson('https://example.invalid', {}, {
    fetchImpl: async () => { throw Error('fake-sensitive-details') },
  }), error => error instanceof SafeAuditError && !error.message.includes('fake-sensitive-details'))
  await assert.rejects(requestJson('https://example.invalid', {}, {
    fetchImpl: async () => new Response('fake-sensitive-details', { status: 502 }),
  }), error => error.message.includes('HTTP 502') && !error.message.includes('fake-sensitive-details'))
})

test('auth shows account and email-confirmation error without echoing credentials', async () => {
  const config = { url: 'https://example.invalid', key: 'sb_publishable_fixture' }
  await assert.rejects(loginWithPassword(config, { email: 'fixture@example.invalid', password: 'fake-password' }, 'B', {
    fetchImpl: async () => new Response(JSON.stringify({ code: 'email_not_confirmed', message: 'raw-details' }), { status: 400 }),
  }), error => error.message.includes('аккаунт B') && error.message.includes('Подтвердите email') &&
    !error.message.includes('raw-details') && !error.message.includes('fake-password'))
})
