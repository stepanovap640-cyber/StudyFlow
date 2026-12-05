import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { smokeConfig, smokeApi, newSmokeTask, cleanupSmokeTask, SmokeError } from '../smoke/support.mjs'

// Standalone Playwright: не создаёт отчётов с аргументами fill(), trace, HAR,
// скриншотов или storageState. Ошибки браузера наружу передаются без raw details.
export async function runSmoke({ config, chromium, expect, fetchImpl = fetch, log = console.log }) {
  const task = newSmokeTask()
  let browser, api, creationAttempted = false, interrupted = false, failure
  const onInterrupt = () => {
    interrupted = true
    log('Остановка: ожидайте завершения аварийной очистки.')
    void browser?.close().catch(() => {})
  }
  process.once('SIGINT', onInterrupt)
  async function step(number, title, action) {
    log(`[${number}/8] ${title}`)
    try {
      if (interrupted) throw new Error()
      const result = await action()
      if (interrupted) throw new Error()
      return result
    } catch { throw new SmokeError(`Не пройден этап ${number}: ${title}. Проверьте доступность сайта и данные тестового аккаунта.`) }
  }
  try {
    log('Подготовка независимой сессии аварийной очистки…')
    api = await smokeApi(config, fetchImpl)
    if (!await api.isAbsent(task)) throw new SmokeError('Уникальная тестовая метка уже существует; запуск остановлен без изменений.')
    browser = await chromium.launch({ headless: true, timeout: 30000 })
    const context = await browser.newContext()
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.setDefaultNavigationTimeout(30000)
    await step(1, 'Открыть опубликованный StudyFlow', async () => {
      const response = await page.goto(config.siteURL, { waitUntil: 'domcontentloaded' })
      if (!response?.ok()) throw new Error()
      await expect(page.getByRole('heading', { name: 'Вход в StudyFlow', exact: true })).toBeVisible({ timeout: 15000 })
    })
    await step(2, 'Авторизоваться', async () => {
      await page.getByLabel('Email', { exact: true }).fill(config.email)
      await page.getByLabel('Пароль', { exact: true }).fill(config.password)
      const [response] = await Promise.all([
        page.waitForResponse(r => r.url().startsWith(`${config.supabaseURL}/auth/v1/token?`) && r.request().method() === 'POST'),
        page.getByRole('button', { name: 'Войти', exact: true }).click(),
      ])
      if (!response.ok()) throw new Error()
      const body = await response.json()
      if (body.user?.id !== api.userId) throw new Error()
      await expect(page.getByRole('button', { name: 'Выйти', exact: true })).toBeVisible({ timeout: 15000 })
      await expect(page.getByRole('button', { name: 'Добавить', exact: true })).toBeEnabled({ timeout: 15000 })
    })
    let taskId
    const card = page.locator('.task-item').filter({ has: page.getByText(task.title, { exact: true }) })
    await step(3, 'Создать уникальную тестовую задачу', async () => {
      await page.getByLabel('Название', { exact: true }).fill(task.title)
      await page.getByLabel('Предмет', { exact: true }).fill(task.subject)
      await page.getByLabel('Дедлайн', { exact: true }).fill('2099-12-31')
      await page.getByLabel('Время дедлайна', { exact: true }).fill('18:30')
      await page.getByLabel('Длительность, дней', { exact: true }).fill('2')
      creationAttempted = true
      const [response] = await Promise.all([
        page.waitForResponse(r => r.url().startsWith(`${config.supabaseURL}/rest/v1/tasks`) &&
          r.request().method() === 'POST' && r.request().postDataJSON()?.title === task.title),
        page.getByRole('button', { name: 'Добавить', exact: true }).click(),
      ])
      if (!response.ok()) throw new Error()
      const row = await response.json()
      taskId = row.id
      if (!taskId || row.title !== task.title || row.subject !== task.subject || row.user_id !== api.userId) throw new Error()
    })
    await step(4, 'Проверить задачу в списке', async () => {
      await expect(card).toHaveCount(1, { timeout: 15000 })
      await expect(card.getByRole('checkbox')).not.toBeChecked()
    })
    await step(5, 'Обновить страницу и проверить сохранение', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(card).toHaveCount(1, { timeout: 20000 })
      await expect(card.getByRole('checkbox')).not.toBeChecked()
    })
    const taskResponse = method => page.waitForResponse(r => {
      const url = new URL(r.url())
      return url.origin === new URL(config.supabaseURL).origin && url.pathname === '/rest/v1/tasks' &&
        url.searchParams.get('id') === `eq.${taskId}` && r.request().method() === method
    })
    await step(6, 'Отметить тестовую задачу выполненной', async () => {
      // Статус меняется после ответа сервера, поэтому ждём PATCH и aria-checked.
      const [response] = await Promise.all([taskResponse('PATCH'), card.getByRole('checkbox').click()])
      if (!response.ok()) throw new Error()
      const row = await response.json()
      if (row.id !== taskId || row.completed !== true) throw new Error()
      await expect(card.getByRole('checkbox')).toBeChecked()
    })
    await step(7, 'Удалить только созданную тестовую задачу', async () => {
      await card.getByRole('button', { name: 'Удалить', exact: true }).click()
      const dialog = page.getByRole('alertdialog')
      await expect(dialog).toContainText(task.title)
      const [response] = await Promise.all([taskResponse('DELETE'), dialog.getByRole('button', { name: 'Удалить', exact: true }).click()])
      if (!response.ok()) throw new Error()
      await expect(card).toHaveCount(0, { timeout: 15000 })
      if (!await api.isAbsent(task)) throw new Error()
    })
    await step(8, 'Выйти из аккаунта', async () => {
      await page.getByRole('button', { name: 'Выйти', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Вход в StudyFlow', exact: true })).toBeVisible({ timeout: 15000 })
    })
  } catch (error) {
    failure = error instanceof SmokeError ? error : new SmokeError('Не удалось запустить браузер или подготовить smoke-тест. Выполните npx playwright install chromium.')
  } finally {
    // API-очистка не зависит от page/context и выполняется даже после падения UI.
    try { await browser?.close() } catch { /* Продолжаем очистку через независимую сессию. */ }
    if (api) {
      try {
        if (creationAttempted) {
          log('Очистка: удаление и проверка отсутствия только тестовой задачи…')
          await cleanupSmokeTask(api, task)
          log('PASS Очистка тестовой задачи.')
        }
      } catch (error) {
        log(error instanceof SmokeError ? error.message : 'Не удалось подтвердить очистку тестовой задачи.')
        failure = new SmokeError('Smoke-тест завершился с ошибкой очистки. Используйте напечатанную точную метку для проверки.')
      } finally {
        try { await api.signOut() }
        catch { failure ??= new SmokeError('Не удалось завершить служебную сессию smoke-теста.') }
      }
    }
    process.off('SIGINT', onInterrupt)
  }
  if (failure) throw failure
  log('PASS Smoke: все 8 этапов выполнены, тестовая задача удалена, выход подтверждён.')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Playwright debug-логи могут содержать аргументы fill(): отключаем до импорта.
  delete process.env.DEBUG
  delete process.env.PWDEBUG
  try {
    const config = await smokeConfig()
    delete process.env.SMOKE_TEST_PASSWORD
    const { chromium, expect } = await import('@playwright/test')
    await runSmoke({ config, chromium, expect })
  } catch (error) {
    console.error(`FAIL ${error instanceof SmokeError ? error.message : 'Smoke-тест не выполнен; подробности скрыты для защиты реквизитов.'}`)
    process.exitCode = 1
  }
}
