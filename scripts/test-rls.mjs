import { readFile } from 'node:fs/promises'
import { auditIsolation } from './rls-audit.mjs'
import { SafeAuditError, readEmail, readPassword } from './rls-terminal.mjs'
import { DEFAULT_TIMEOUT_MS, requestJson, loginWithPassword, httpProblem } from './rls-http.mjs'

// Читаем из файла только публичную конфигурацию, не тестовые пароли.
async function publicConfig() {
  const values = { ...process.env }
  try {
    const source = await readFile(new URL('../.env.local', import.meta.url), 'utf8')
    for (const line of source.split(/\r?\n/)) {
      const match = /^(VITE_SUPABASE_URL|VITE_SUPABASE_PUBLISHABLE_KEY)\s*=\s*(.*?)\s*$/.exec(line)
      if (match && !values[match[1]]) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw new SafeAuditError('Не удалось прочитать публичную конфигурацию.')
  }
  const url = values.VITE_SUPABASE_URL
  const key = values.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !URL.canParse(url) || new URL(url).protocol !== 'https:' || !key?.startsWith('sb_publishable_')) {
    throw new SafeAuditError('Нужны HTTPS VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY. Secret/service_role не допускаются.')
  }
  return { url: new URL(url).origin, key }
}

async function credentials() {
  const values = {}
  const interactive = process.stdin.isTTY && process.stdout.isTTY
  for (const actor of ['A', 'B']) {
    console.log(`\nАккаунт ${actor} (${actor === 'A' ? 'первый' : 'второй'} тестовый пользователь)`)
    const emailName = `STUDYFLOW_TEST_${actor}_EMAIL`
    const passwordName = `STUDYFLOW_TEST_${actor}_PASSWORD`
    try {
      if ((!process.env[emailName] || !process.env[passwordName]) && !interactive) {
        throw new SafeAuditError('Запустите npm run test:rls в интерактивном терминале для скрытого ввода паролей.')
      }
      const email = process.env[emailName]?.trim() ?? await readEmail(`Email аккаунта ${actor}: `)
      const password = process.env[passwordName] ?? await readPassword(`Пароль аккаунта ${actor} (ввод скрыт; завершите Enter): `)
      if (!email || !password) throw new SafeAuditError(`Аккаунт ${actor}: email и пароль не должны быть пустыми.`)
      values[actor] = { email, password }
      console.log(`Данные аккаунта ${actor} получены.${actor === 'A' ? ' Далее введите данные аккаунта B.' : ''}`)
    } finally { delete process.env[emailName]; delete process.env[passwordName] }
  }
  return values
}

async function main() {
  console.log('Этап 1/6: проверка публичной конфигурации.')
  const config = await publicConfig()
  if (process.argv.includes('--check-config')) {
    console.log('PASS Публичная конфигурация прочитана. Сеть и тестовые аккаунты не использовались.')
    return
  }
  console.log('Этап 2/6: ввод данных двух аккаунтов. Сетевые запросы начнутся после ввода обоих.')
  const logins = await credentials()
  const tokens = {}
  const users = {}
  try {
    if (process.argv.includes('--check-input')) {
      console.log('PASS Ввод обоих аккаунтов завершён. Пароли скрыты; сетевые запросы не выполнялись.')
      return
    }
    console.log(`Этап 3/6: вход в Supabase. Таймаут каждого запроса — ${DEFAULT_TIMEOUT_MS / 1000} с.`)
    for (const actor of ['A', 'B']) {
      console.log(`Выполняется вход аккаунта ${actor}…`)
      const result = await loginWithPassword(config, logins[actor], actor)
      logins[actor].password = ''
      users[actor] = result.userId
      tokens[actor] = result.token
      console.log(`PASS Вход аккаунта ${actor}.`)
    }
    if (users.A === users.B) throw new SafeAuditError('Нужны два разных подтверждённых тестовых аккаунта.')
    console.log('Этап 4/6: 28 проверок изоляции. Изменяются только тестовые фикстуры.')
    const request = async ({ actor, method, query, body }) => {
      const url = new URL('/rest/v1/tasks', config.url)
      url.search = new URLSearchParams(query).toString()
      const headers = { apikey: config.key, 'Content-Type': 'application/json', Prefer: 'return=representation' }
      if (actor !== 'anon') headers.Authorization = `Bearer ${tokens[actor]}`
      return requestJson(url, { method, headers,
        body: body === undefined ? undefined : JSON.stringify(body) })
    }
    const result = await auditIsolation({ request, users })
    console.log(`Результат: PASS=${result.passed}/28, FAIL=${result.failures.length}, очистка=${result.cleanupPassed ? 'PASS' : 'FAIL'}.`)
    if (result.failures.length || result.passed !== 28) process.exitCode = 1
  } finally {
    console.log('Этап 6/6: очистка реквизитов в памяти и завершение тестовых сессий.')
    for (const actor of ['A', 'B']) {
      if (logins[actor]) logins[actor].password = ''
      if (tokens[actor]) {
        console.log(`Завершение сессии аккаунта ${actor}…`)
        try {
          const r = await requestJson(`${config.url}/auth/v1/logout?scope=local`, {
            method: 'POST', headers: { apikey: config.key, Authorization: `Bearer ${tokens[actor]}` },
          })
          if (r.status >= 400) console.log(`WARN Сессия ${actor}: ${httpProblem(r.status)}.`)
        } catch (error) {
          console.log(`WARN Сессия ${actor}: ${error instanceof SafeAuditError ? error.message : 'не удалось завершить сессию'}`)
        }
      }
      delete tokens[actor]
    }
    console.log('Скрипт завершён.')
  }
}
main().catch(error => {
  console.error(`ERROR ${error instanceof SafeAuditError ? error.message : 'Проверка прервана; подробности скрыты для защиты реквизитов.'}`)
  process.exitCode = 1
})
