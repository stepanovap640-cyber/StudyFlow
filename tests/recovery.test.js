import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPasswordRecoveryService } from '../src/services/passwordRecovery.js'
import { authRedirectUrl, recoveryCallbackState, recoveryAfterSession, RESET_SENT_MESSAGE,
  validateResetEmail, validateNewPassword, updateRecoveryLocation, readRecoveryUser,
  rememberRecoveryUser, RECOVERY_CONTEXT_KEY, isExpiredRecovery } from '../src/utils/recovery.js'

const session = { user: { id: 'user-a' } }

test('reset response is identical for registered, absent and explicitly unknown accounts', async () => {
  const requests = []
  const service = createPasswordRecoveryService({ resetPasswordForEmail: async (email, options) => {
    requests.push({ email, options })
    return { error: email.startsWith('unknown') ? { code: 'user_not_found' } : null }
  } })
  const redirect = authRedirectUrl('https://stepanovap640-cyber.github.io', '/StudyFlow/')
  for (const email of ['registered@example.invalid', 'absent@example.invalid', 'unknown@example.invalid']) {
    assert.equal(await service.request(` ${email} `, redirect), RESET_SENT_MESSAGE)
  }
  assert.ok(requests.every(r => r.options.redirectTo === 'https://stepanovap640-cyber.github.io/StudyFlow/'))
  assert.ok(requests.every(r => r.email === r.email.trim()))
})

test('reset validates email and propagates network/rate errors without false success', async () => {
  let calls = 0
  const failure = { status: 429, code: 'over_email_send_rate_limit' }
  const service = createPasswordRecoveryService({ resetPasswordForEmail: async () => { calls++; return { error: failure } } })
  await assert.rejects(service.request('bad', 'https://example.com/'), /корректный email/)
  assert.equal(calls, 0)
  await assert.rejects(service.request('fixture@example.invalid', 'https://example.com/'), error => error === failure)
  const offline = createPasswordRecoveryService({ resetPasswordForEmail: async () => { throw new TypeError('offline') } })
  await assert.rejects(offline.request('fixture@example.invalid', 'https://example.com/'), TypeError)
})

test('redirect preserves Pages subpath and local root without arbitrary target parameters', () => {
  assert.equal(authRedirectUrl('https://stepanovap640-cyber.github.io', '/StudyFlow/'), 'https://stepanovap640-cyber.github.io/StudyFlow/')
  assert.equal(authRedirectUrl('http://localhost:5173', '/'), 'http://localhost:5173/')
})

test('callback classifies recovery, expired link and normal signup separately', () => {
  const base = 'https://example.com/StudyFlow/'
  assert.equal(recoveryCallbackState(base + '#type=recovery&access_token=fixture'), 'pending')
  assert.equal(recoveryCallbackState(base + '#error=access_denied&error_code=otp_expired'), 'invalid')
  assert.equal(recoveryCallbackState(base + '?recovery=1'), 'pending')
  assert.equal(recoveryCallbackState(base + '#type=signup'), 'none')
})

test('only verified recovery event or matching saved context opens password form', () => {
  const state = { event: 'INITIAL_SESSION', session, current: 'pending', callback: 'pending', savedUserId: null }
  assert.equal(recoveryAfterSession(state), 'invalid') // One query flag does not authorize recovery.
  assert.equal(recoveryAfterSession({ ...state, event: 'PASSWORD_RECOVERY' }), 'ready')
  assert.equal(recoveryAfterSession({ ...state, savedUserId: 'user-a' }), 'ready')
  assert.equal(recoveryAfterSession({ ...state, savedUserId: 'user-b' }), 'invalid')
  assert.equal(recoveryAfterSession({ ...state, current: 'ready', savedUserId: 'user-b' }), 'invalid')
  assert.equal(recoveryAfterSession({ ...state, callback: 'invalid', savedUserId: 'user-a' }), 'invalid')
  assert.equal(recoveryAfterSession({ ...state, event: 'SIGNED_OUT', session: null, current: 'ready' }), 'invalid')
  assert.equal(recoveryAfterSession({ ...state, event: 'USER_UPDATED', current: 'complete' }), 'complete')
  assert.equal(recoveryAfterSession({ ...state, current: 'none', callback: 'none', savedUserId: null }), 'none')
})

test('URL cleanup removes tokens and errors while preserving subpath and non-auth values', () => {
  const url = 'https://example.com/StudyFlow/?theme=light#type=recovery&access_token=fixture&refresh_token=fixture&error_code=otp_expired'
  assert.equal(updateRecoveryLocation(url, true), '/StudyFlow/?theme=light&recovery=1')
  assert.equal(updateRecoveryLocation('https://example.com/StudyFlow/?theme=light&recovery=1', false), '/StudyFlow/?theme=light')
})

test('recovery marker stores only user ID, clears, and tolerates blocked sessionStorage', () => {
  const data = new Map()
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }
  rememberRecoveryUser(storage, 'user-a')
  assert.deepEqual([...data], [[RECOVERY_CONTEXT_KEY, 'user-a']])
  assert.equal(readRecoveryUser(storage), 'user-a')
  rememberRecoveryUser(storage, null)
  assert.equal(data.size, 0)
  assert.doesNotThrow(() => rememberRecoveryUser(null, 'user-a'))
  assert.equal(readRecoveryUser(null), null)
})

test('password validation rejects short, empty confirmation and mismatched values', () => {
  assert.match(validateNewPassword('short', 'short'), /8 символов/)
  assert.match(validateNewPassword('fixture-long', ''), /Повторите/)
  assert.match(validateNewPassword('fixture-long', 'different'), /не совпадают/)
  assert.equal(validateNewPassword('fixture-long', 'fixture-long'), '')
  assert.equal(validateResetEmail(' valid@example.invalid '), '')
})

test('password update sends only password and distinguishes expired sessions', async () => {
  const payloads = []
  const service = createPasswordRecoveryService({ updateUser: async payload => { payloads.push(payload); return { error: null } } })
  await service.update('fake-new-password')
  assert.deepEqual(payloads, [{ password: 'fake-new-password' }])
  const expired = { code: 'bad_jwt', status: 401 }
  const failing = createPasswordRecoveryService({ updateUser: async () => ({ error: expired }) })
  await assert.rejects(failing.update('fake-new-password'), error => error === expired)
  assert.equal(isExpiredRecovery(expired), true)
  assert.equal(isExpiredRecovery({ code: 'otp_expired' }), true)
  assert.equal(isExpiredRecovery({ name: 'TypeError' }), false)
})
