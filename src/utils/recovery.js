export const RECOVERY_CONTEXT_KEY = 'studyflow.password-recovery.v1'
export const RESET_SENT_MESSAGE = 'Если аккаунт с таким email существует, на него придёт письмо со ссылкой для восстановления пароля.'
export const INVALID_RECOVERY_MESSAGE = 'Ссылка недействительна или срок её действия истёк. Запросите новое письмо для восстановления пароля.'

export function recoveryCallbackState(href) {
  const url = new URL(href)
  const hash = new URLSearchParams(url.hash.slice(1))
  if (hash.has('error') || hash.has('error_code')) return 'invalid'
  if (hash.get('type') === 'recovery' || url.searchParams.get('recovery') === '1') return 'pending'
  return 'none'
}

export function authRedirectUrl(origin, base) {
  return new URL(base, origin).href
}

export function validateResetEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? '' : 'Введите корректный email.'
}

export function validateNewPassword(password, confirmation) {
  if (password.length < 8) return 'Используйте пароль длиной не менее 8 символов.'
  if (!confirmation) return 'Повторите новый пароль.'
  if (password !== confirmation) return 'Пароли не совпадают.'
  return ''
}

export function readRecoveryUser(storage) {
  try { return storage.getItem(RECOVERY_CONTEXT_KEY) } catch { return null }
}

export function rememberRecoveryUser(storage, userId) {
  try {
    if (userId) storage.setItem(RECOVERY_CONTEXT_KEY, userId)
    else storage.removeItem(RECOVERY_CONTEXT_KEY)
  } catch { /* Без sessionStorage повторное открытие потребует нового письма. */ }
}

export function isExpiredRecovery(error) {
  return error?.status === 401 || error?.status === 403 ||
    ['otp_expired', 'bad_jwt', 'session_not_found', 'refresh_token_not_found', 'refresh_token_already_used', 'user_not_found'].includes(error?.code)
}

export function recoveryAfterSession({ event, session, current, callback, savedUserId }) {
  if (event === 'PASSWORD_RECOVERY' && session?.user?.id) return 'ready'
  if (current === 'complete') return current
  if (callback === 'invalid' && current !== 'ready') return 'invalid'
  if (!session) return current === 'ready' || current === 'pending' ? 'invalid' : current
  if (current === 'ready') return savedUserId === session.user.id ? 'ready' : 'invalid'
  if (savedUserId && session.user.id === savedUserId) return 'ready'
  if (current === 'pending') return 'invalid'
  return 'none'
}

export function updateRecoveryLocation(href, active) {
  const url = new URL(href)
  if (active) url.searchParams.set('recovery', '1')
  else url.searchParams.delete('recovery')
  const hash = new URLSearchParams(url.hash.slice(1))
  for (const key of ['access_token', 'refresh_token', 'expires_at', 'expires_in', 'token_type', 'type', 'error', 'error_code', 'error_description']) hash.delete(key)
  url.hash = hash.toString()
  return url.pathname + url.search + url.hash
}
