import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function validatePagesEnvironment(env) {
  const url = env.VITE_SUPABASE_URL?.trim()
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !URL.canParse(url)) throw new Error('Задайте VITE_SUPABASE_URL в repository secrets GitHub Actions.')
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('VITE_SUPABASE_URL должен быть HTTPS-адресом проекта без паролей и параметров.')
  }
  if (!key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error('Задайте VITE_SUPABASE_PUBLISHABLE_KEY: допустим только Publishable key, не Secret/service_role.')
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    validatePagesEnvironment(process.env)
    console.log('PASS Публичная конфигурация Supabase проверена; значения не выводятся.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
