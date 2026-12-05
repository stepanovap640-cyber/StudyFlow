import { SafeAuditError } from './rls-terminal.mjs'

export const DEFAULT_TIMEOUT_MS = 15000

export async function requestJson(url, options = {}, {
  timeoutMs = DEFAULT_TIMEOUT_MS, fetchImpl = fetch,
} = {}) {
  const controller = new AbortController()
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new SafeAuditError(`Сервер не ответил за ${timeoutMs / 1000} с. Проверьте интернет и доступность Supabase.`))
    }, timeoutMs)
  })
  try {
    // Таймаут покрывает и соединение, и чтение тела ответа, а не только fetch().
    return await Promise.race([deadline, (async () => {
      const response = await fetchImpl(url, { ...options, signal: controller.signal })
      const text = await response.text()
      let data = null
      try { data = text ? JSON.parse(text) : null }
      catch { throw new SafeAuditError(`Сервер вернул некорректный ответ (HTTP ${response.status}).`) }
      return { status: response.status, data, code: data?.code ?? data?.error_code }
    })()])
  } catch (error) {
    if (error instanceof SafeAuditError) throw error
    throw new SafeAuditError('Ошибка соединения с Supabase. Проверьте интернет, VPN и адрес проекта.')
  } finally { clearTimeout(timer) }
}

export function httpProblem(status) {
  if (status === 401) return 'HTTP 401: нет действующей авторизации'
  if (status === 403) return 'HTTP 403: операция запрещена'
  if (status === 429) return 'HTTP 429: слишком много запросов; повторите позже'
  if (status >= 500) return `HTTP ${status}: ошибка сервера Supabase`
  return `HTTP ${status}`
}

export async function loginWithPassword(config, credentials, actor, options) {
  let result
  try {
    result = await requestJson(`${config.url}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: config.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    }, options)
  } catch (error) {
    throw new SafeAuditError(`Аккаунт ${actor}: ${error.message}`)
  }
  if (result.status !== 200 || !result.data?.access_token || !result.data?.user?.id) {
    const reason = result.code === 'email_not_confirmed' ? 'Подтвердите email по ссылке из письма.'
      : result.status === 400 || result.status === 422 ? 'Проверьте email и пароль.'
        : httpProblem(result.status)
    throw new SafeAuditError(`Не удалось войти в аккаунт ${actor}. ${reason}`)
  }
  return { token: result.data.access_token, userId: result.data.user.id }
}
