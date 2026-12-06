# GitHub Actions и GitHub Pages

Ожидаемый адрес: https://stepanovap640-cyber.github.io/StudyFlow/.
Первый deploy выполнен успешно: https://github.com/stepanovap640-cyber/StudyFlow/actions/runs/47531637875.
Отдельная задача smoke также прошла успешно:
https://github.com/stepanovap640-cyber/StudyFlow/actions/runs/47533771885.

## Что делает workflow

.github/workflows/ci-pages.yml запускается при pull request, push в main
и вручную через workflow_dispatch. Job Checks использует Node.js 22 и выполняет
npm ci, npm test, npm run lint, npm run build и проверку путей ресурсов сборки.

Для PR, включая fork, сборка использует заглушки Supabase: production secrets
не передаются, артефакт для Pages не загружается, публикация не запускается.
Настоящие аккаунты и данные Supabase в CI не используются. npm run test:rls
не входит в CI, поскольку требует двух тестовых аккаунтов и изменяет фикстуры.
Playwright smoke не запускается в PR; отдельная задача smoke выполняется только
после успешной публикации main.

Для push/manual на main сборка получает публичную конфигурацию из repository
secrets. При отсутствующей или недопустимой конфигурации сборка останавливается.
Job Deploy GitHub Pages зависит от успешного Checks и публикует его артефакт
из dist: пересборки с другим содержимым на этапе deploy нет. На других ветках
ручной запуск выполняет Checks с заглушками, без production secrets и публикации.

GITHUB_TOKEN по умолчанию имеет только contents: read. Только deploy получает
pages: write и id-token: write. Checkout не сохраняет Git-credentials.
Actions закреплены полными SHA; личный GitHub-токен не нужен. Публикации main
выполняются последовательно, старый деплой не прерывается новым push.

## Ручные настройки GitHub

Откройте репозиторий https://github.com/stepanovap640-cyber/StudyFlow.

1. Settings → Actions → General: разрешите GitHub Actions и используемые
   официальные actions/* (если в репозитории есть ограничивающая политика).
   Workflow permissions можно оставить Read repository contents and packages;
   нужные deploy-права заданы в workflow. Разрешение создавать/одобрять PR не нужно.
2. Settings → Secrets and variables → Actions → Secrets → New repository secret.
   Добавьте два repository secrets, без кавычек и переносов строки:

   | Name | Value |
   | --- | --- |
   | VITE_SUPABASE_URL | HTTPS Project URL из панели Supabase |
   | VITE_SUPABASE_PUBLISHABLE_KEY | Publishable key, начинающийся с sb_publishable_ |

   Не используйте environment secrets вместо repository secrets: job Checks
   не связан с environment github-pages и не сможет их прочитать.
3. Settings → Pages → Build and deployment → Source: GitHub Actions.
   Не выбирайте ветку gh-pages и не создавайте дополнительный workflow из шаблона.
4. Если environment github-pages уже существует, в Settings → Environments
   разрешите деплой из main (Deployment branches and tags). Если его ещё нет,
   GitHub создаст его при первом запуске deploy; проверьте настройки после этого.
   Для автоматического деплоя не добавляйте обязательное ручное одобрение.
5. После отдельно согласованных commit/push откройте Actions → StudyFlow CI and
   Pages. Дождитесь зелёных Checks и Deploy GitHub Pages. Для ручного запуска
   выберите Run workflow → main. До попадания workflow в main этот пункт может
   отсутствовать. При ошибке сначала исправьте её; предыдущая публикация остаётся.
6. Рекомендуется защитить main через Rules → Rulesets / Branch protection:
   требовать pull request и успешную проверку Checks. Выберите её после первого
   запуска, когда название появится в списке. Это дополнение к обязательной
   зависимости deploy от Checks, а не условие работы самого workflow.

## Ручные настройки Supabase

В текущем проекте откройте Authentication → URL Configuration.

- Site URL: https://stepanovap640-cyber.github.io/StudyFlow/
- Redirect URLs: добавьте точный адрес
  https://stepanovap640-cyber.github.io/StudyFlow/
- Для разработки сохраните http://localhost:5173/**.
- Если планируете проверять подтверждение email через локальный production preview,
  дополнительно разрешите http://localhost:4173/StudyFlow/.

Не используйте общий wildcard github.io. Не изменяйте SQL-схему или RLS для
публикации. Если шаблоны писем менялись вручную, проверьте, что ссылка использует
ConfirmationURL / настроенный RedirectTo, а не жёстко заданный localhost.

В приложении emailRedirectTo учитывает Vite BASE_URL: локально возвращает на
корень, на Pages — на /StudyFlow/. Для входа по email/паролю OAuth GitHub
настраивать не требуется. После публикации авторизация выполняется заново:
браузерные сессии localhost и github.io имеют разные origin.

## Переменные окружения и публичность

Workflow передаёт URL и Publishable key через env только шагу production-сборки.
Значения не печатаются, .env-файл из них не создаётся. В artifact загружается
только dist. Исходный .env.local остаётся исключённым из Git.

Все VITE_* значения встраиваются в JavaScript и доступны посетителям сайта,
даже если исходно хранятся в GitHub Secrets. Publishable key предназначен для
этого; защиту задач обеспечивают Supabase Auth и RLS. Secret key, service_role,
пароли базы/аккаунтов и пользовательские токены нельзя добавлять ни в сборку,
ни в переменные VITE_*. После смены публичной конфигурации требуется новая сборка.

## Локальная проверка сборки под Pages

```sh
npm test
npm run lint
DEPLOY_BASE_PATH=/StudyFlow/ npm run build
node scripts/check-pages-build.mjs
DEPLOY_BASE_PATH=/StudyFlow/ npm run preview -- --port 4173 --strictPort
```

Откройте http://localhost:4173/StudyFlow/. Для локальной проверки конфигурации
без вывода её значений можно выполнить:

```sh
node --env-file=.env.local scripts/check-pages-env.mjs
```

Обычный npm run dev продолжает работать по http://localhost:5173/.
Проект пока не использует клиентский роутер: список, календарь и Гант
переключаются состоянием React. Дополнительный 404.html для этих режимов не нужен.

## Проверка первого опубликованного сайта

После успешного deploy вручную проверьте публичный адрес, загрузку CSS/JS,
регистрацию и возврат из письма на /StudyFlow/, вход/выход, сохранение задачи,
календарь, Гант и мобильную форму. Локальный Playwright smoke опубликованного
сайта прошёл 8/8 этапов и очистку по подтверждению пользователя. Для CI добавлена
отдельная задача smoke после deploy; её настройки приведены ниже.

## Источники

- Vite: https://vite.dev/guide/static-deploy.html#github-pages
- GitHub Pages workflows: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- GitHub Secrets: https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets
- Supabase Redirect URLs: https://supabase.com/docs/guides/auth/redirect-urls

## Результаты локальной проверки подготовки — 05.12.2026

- npm test: 21 успешный тест, включая проверку допустимой конфигурации Pages.
- npm run lint: успешно, без предупреждений.
- Сборка DEPLOY_BASE_PATH=/StudyFlow/: успешно; прежнее предупреждение Vite
  о JS-чанке более 500 kB сохраняется.
- check-pages-env.mjs и check-pages-build.mjs: успешно, без вывода значений.
- YAML разобран; проверены события, зависимость deploy от Checks, условие main,
  права токена и закрепление actions/* по полным SHA.
- Скомпилированный emailRedirectTo содержит /StudyFlow/. Локальный base остаётся /.
- HTTP preview с DEPLOY_BASE_PATH=/StudyFlow/: страница и CSS/JS доступны
  с HTTP 200 и правильными MIME-типами. Проверка не использовала браузер/Playwright
  и не создавала аккаунтов или задач.
- После подготовки первый запуск Checks и Deploy GitHub Pages завершился успешно
  (ссылка в начале документа). Все три этапа Checks → Deploy → Smoke прошли
  в запуске 47533771885. Каждый новый релиз требует проверки своего запуска.


## Smoke после deploy: дополнительные ручные настройки

В Settings → Secrets and variables → Actions → Secrets добавьте repository
secrets SMOKE_TEST_EMAIL и SMOKE_TEST_PASSWORD для подтверждённого тестового
аккаунта StudyFlow. Пароль не нужен в настройках Pages, Supabase Site URL или
workflow-файле. Уже добавленные VITE_SUPABASE_URL и
VITE_SUPABASE_PUBLISHABLE_KEY менять не нужно; они нужны также для API-очистки.

Задача smoke использует Node.js 22, npm ci, установку Chromium и его Linux-
зависимостей через npx playwright install --with-deps chromium. Только шаг
Run smoke against published site получает четыре значения через env secrets.
Права GITHUB_TOKEN для smoke — только contents: read. Публикация отчётов с
авторизованным состоянием и включение debug/trace не требуются.

После отдельно согласованных commit/push откройте Actions → StudyFlow CI and
Pages и дождитесь последовательности Checks → Deploy GitHub Pages → Smoke
published StudyFlow. При отсутствии secrets задача не пропускается, а падает
с безопасным сообщением о недостающих переменных. Её ошибка не откатывает уже
опубликованный сайт. Задача уже проверена на GitHub (запуск 47533771885);
локальный прогон подтверждён пользователем в artifacts/SMOKE_VERIFICATION.md.

## Восстановление пароля

Recovery использует те же разрешённые корневые адреса localhost и /StudyFlow/.
Дополнительный маршрут/secret не нужен. Пользователь подтвердил ручную проверку
через реальное письмо; пароль smoke-аккаунта не менялся. После финального deploy
рекомендуется повторить письмо с возвратом на публичный /StudyFlow/:
CI-smoke сам не проверяет recovery. Инструкция — README.md.
