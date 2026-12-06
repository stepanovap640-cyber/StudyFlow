import { createClient } from '@supabase/supabase-js'
import { recoveryCallbackState } from '../utils/recovery'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
// Запоминаем только тип callback до того, как SDK уберёт токены из URL.
export const initialRecoveryCallback = recoveryCallbackState(window.location.href)

export const configurationError = !url || !key
  ? 'Не настроено подключение. Заполните VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY в .env.local и перезапустите приложение.'
  : !URL.canParse(url) || !['https:', 'http:'].includes(new URL(url).protocol) || !key.startsWith('sb_publishable_')
    ? 'Проверьте URL проекта и публичный Publishable key в .env.local.'
    : ''

// В браузер передаётся только publishable key. Защиту строк обеспечивает RLS.
export const supabase = configurationError ? null : createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  global: {
    fetch: (input, options) => fetch(input, {
      ...options,
      signal: options?.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(20000)])
        : AbortSignal.timeout(20000),
    }),
  },
})
