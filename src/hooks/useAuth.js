import { useEffect, useRef, useState } from 'react'
import { configurationError, supabase } from '../lib/supabase'
import { getErrorMessage } from '../utils/errors'

export function useAuth() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(!configurationError)
  const [error, setError] = useState(configurationError)
  const [attempt, setAttempt] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const logoutLock = useRef(false)

  useEffect(() => {
    if (!supabase) return
    let active = true
    let authChanged = false
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      if (event !== 'INITIAL_SESSION') authChanged = true
      setSession(nextSession)
      setLoading(false)
    })
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active || authChanged) return
      if (sessionError) setError(getErrorMessage(sessionError, 'Не удалось восстановить сессию. Повторите попытку.'))
      else setSession(data.session)
      setLoading(false)
    }).catch((sessionError) => {
      if (!active || authChanged) return
      setError(getErrorMessage(sessionError))
      setLoading(false)
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [attempt])

  async function signIn(email, password) {
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) throw authError
    setError('')
  }

  async function signUp(email, password) {
    const { data, error: authError } = await supabase.auth.signUp({
      email, password,
      options: { emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href },
    })
    if (authError) throw authError
    setError('')
    return Boolean(data.session)
  }

  async function signOut() {
    if (logoutLock.current) return
    logoutLock.current = true
    setSigningOut(true)
    setError('')
    try {
      const { error: authError } = await supabase.auth.signOut({ scope: 'local' })
      if (authError) throw authError
      setSession(null)
    } catch (authError) {
      setError(getErrorMessage(authError, 'Не удалось выйти. Попробуйте ещё раз.'))
    } finally { logoutLock.current = false; setSigningOut(false) }
  }

  return { session, loading, error, signingOut, signIn, signUp, signOut,
    retry: () => { setLoading(true); setError(''); setAttempt((current) => current + 1) } }
}
