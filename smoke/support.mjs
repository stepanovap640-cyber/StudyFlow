import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { requestJson, loginWithPassword } from '../scripts/rls-http.mjs'
import { validatePagesEnvironment } from '../scripts/check-pages-env.mjs'

export class SmokeError extends Error {}

export async function smokeConfig(env = process.env) {
  const values = { ...env }
  try {
    const source = await readFile(new URL('../.env.local', import.meta.url), 'utf8')
    for (const line of source.split(/\r?\n/)) {
      const match = /^(VITE_SUPABASE_URL|VITE_SUPABASE_PUBLISHABLE_KEY)\s*=\s*(.*?)\s*$/.exec(line)
      if (match && !values[match[1]]) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw new SmokeError('Не удалось прочитать публичную конфигурацию Supabase.')
  }
  if (!env.SMOKE_TEST_EMAIL?.trim() || !env.SMOKE_TEST_PASSWORD) {
    throw new SmokeError('Задайте SMOKE_TEST_EMAIL и SMOKE_TEST_PASSWORD в окружении терминала. Пароль не записывайте в файлы.')
  }
  try { validatePagesEnvironment(values) }
  catch { throw new SmokeError('Для аварийной очистки нужны корректные VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY в .env.local или окружении.') }
  return {
    siteURL: 'https://stepanovap640-cyber.github.io/StudyFlow/',
    supabaseURL: values.VITE_SUPABASE_URL.trim().replace(/\/$/, ''),
    key: values.VITE_SUPABASE_PUBLISHABLE_KEY.trim(),
    email: env.SMOKE_TEST_EMAIL.trim(), password: env.SMOKE_TEST_PASSWORD,
  }
}

export function newSmokeTask() {
  const marker = `StudyFlow smoke ${randomUUID()}`
  return { title: marker, subject: marker }
}

export async function smokeApi(config, fetchImpl = fetch) {
  let login
  try {
    login = await loginWithPassword({ url: config.supabaseURL, key: config.key },
      { email: config.email, password: config.password }, 'smoke', { fetchImpl })
  } catch {
    throw new SmokeError('Не удалось подготовить сессию очистки. Проверьте SMOKE_TEST_EMAIL, SMOKE_TEST_PASSWORD, подтверждение email и соединение.')
  }
  const options = { fetchImpl }
  const headers = { apikey: config.key, Authorization: `Bearer ${login.token}`, Prefer: 'return=representation' }
  const call = async (method, task) => {
    // Все операции ограничены владельцем и двумя точными уникальными значениями.
    if (!/^StudyFlow smoke [0-9a-f-]{36}$/.test(task.title) || task.subject !== task.title) {
      throw new SmokeError('Операция остановлена: недопустимая область тестовой задачи.')
    }
    const url = new URL('/rest/v1/tasks', config.supabaseURL)
    url.search = new URLSearchParams({ select: 'id', user_id: `eq.${login.userId}`,
      title: `eq.${task.title}`, subject: `eq.${task.subject}` }).toString()
    try { return await requestJson(url, { method, headers }, options) }
    catch { throw new SmokeError('API тестовой задачи недоступен: ошибка соединения или таймаут. Проверьте Supabase.') }
  }
  return {
    userId: login.userId,
    async isAbsent(task) {
      const r = await call('GET', task)
      if (r.status !== 200 || !Array.isArray(r.data)) throw new SmokeError('Не удалось проверить наличие тестовой задачи через API.')
      return r.data.length === 0
    },
    async remove(task) {
      const r = await call('DELETE', task)
      if (r.status !== 200 || !Array.isArray(r.data)) throw new SmokeError('API не подтвердил удаление тестовой задачи.')
    },
    async signOut() {
      const r = await requestJson(`${config.supabaseURL}/auth/v1/logout?scope=local`, { method: 'POST', headers }, options)
      if (r.status >= 400) throw new SmokeError('Не удалось завершить служебную сессию очистки.')
    },
  }
}

export async function cleanupSmokeTask(api, task, { attempts = 3, pause = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await api.remove(task)
      if (await api.isAbsent(task)) return
    } catch { /* Повторяем только операции с уникальной фикстурой. */ }
    if (attempt < attempts) await pause(1000)
  }
  throw new SmokeError(`Очистка не подтверждена. Проверьте только задачу с точными title и subject: ${task.title}`)
}
