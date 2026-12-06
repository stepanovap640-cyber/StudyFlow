import { useEffect, useRef, useState } from 'react'
import { configurationError, initialRecoveryCallback, supabase } from '../lib/supabase'
import { getErrorMessage } from '../utils/errors'
import { createPasswordRecoveryService } from '../services/passwordRecovery'
import { authRedirectUrl, isExpiredRecovery, readRecoveryUser, rememberRecoveryUser,
  recoveryAfterSession, updateRecoveryLocation } from '../utils/recovery'

const recoveryService = createPasswordRecoveryService(supabase?.auth)
function recoveryStorage() {
  try { return window.sessionStorage } catch { return null }
}
function setRecoveryLocation(active) {
  window.history.replaceState(null, '', updateRecoveryLocation(window.location.href, active))
}

export function useAuth() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(!configurationError)
  const [error, setError] = useState(configurationError)
  const [attempt, setAttempt] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const logoutLock = useRef(false)
  const [recovery, setRecovery] = useState(() => initialRecoveryCallback !== 'none'
    ? initialRecoveryCallback : readRecoveryUser(recoveryStorage()) ? 'pending' : 'none')
  const recoveryRef = useRef(recovery)
  const callbackRef = useRef(initialRecoveryCallback)
  const recoveryUserRef = useRef(readRecoveryUser(recoveryStorage()))

  function changeRecovery(next) {
    recoveryRef.current = next
    setRecovery(next)
  }

  useEffect(() => {
    if (!supabase) return
    let active = true
    let authChanged = false
    function acceptSession(event, nextSession) {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY' && nextSession?.user?.id) recoveryUserRef.current = nextSession.user.id
      const next = recoveryAfterSession({ event, session: nextSession,
        current: recoveryRef.current, callback: callbackRef.current,
        savedUserId: recoveryUserRef.current || readRecoveryUser(recoveryStorage()) })
      changeRecovery(next)
      if (next === 'ready') {
        rememberRecoveryUser(recoveryStorage(), nextSession.user.id)
        setRecoveryLocation(true)
      } else if (next === 'invalid') {
        recoveryUserRef.current = null
        rememberRecoveryUser(recoveryStorage(), null)
        setRecoveryLocation(false)
      }
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      if (event !== 'INITIAL_SESSION') authChanged = true
      acceptSession(event, nextSession)
      setLoading(false)
    })
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active || authChanged) return
      if (sessionError) {
        setError(getErrorMessage(sessionError, 'Не удалось восстановить сессию. Повторите попытку.'))
        acceptSession('INITIAL_SESSION', null)
      } else acceptSession('INITIAL_SESSION', data.session)
      setLoading(false)
    }).catch((sessionError) => {
      if (!active || authChanged) return
      setError(getErrorMessage(sessionError))
      acceptSession('INITIAL_SESSION', null)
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
      options: { emailRedirectTo: authRedirectUrl(window.location.origin, import.meta.env.BASE_URL) },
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

  function requestPasswordReset(email) {
    return recoveryService.request(email, authRedirectUrl(window.location.origin, import.meta.env.BASE_URL))
  }

  async function updatePassword(password) {
    if (recoveryRef.current !== 'ready' || !session || session.user.id !== recoveryUserRef.current) throw new Error('Нет действующей сессии восстановления.')
    try {
      await recoveryService.update(password)
      rememberRecoveryUser(recoveryStorage(), null)
      recoveryUserRef.current = null
      setRecoveryLocation(false)
      changeRecovery('complete')
    } catch (failure) {
      if (isExpiredRecovery(failure)) {
        rememberRecoveryUser(recoveryStorage(), null)
        recoveryUserRef.current = null
        setRecoveryLocation(false)
        changeRecovery('invalid')
      }
      throw failure
    }
  }

  async function dismissRecovery() {
    if (session && recoveryRef.current !== 'complete') {
      const { error: logoutError } = await supabase.auth.signOut({ scope: 'local' })
      if (logoutError) throw logoutError
      setSession(null)
    }
    rememberRecoveryUser(recoveryStorage(), null)
    recoveryUserRef.current = null
    setRecoveryLocation(false)
    callbackRef.current = 'none'
    changeRecovery('none')
    setError('')
  }

  return { session, loading, error, signingOut, signIn, signUp, signOut,
    recovery, requestPasswordReset, updatePassword, dismissRecovery,
    retry: () => { setLoading(true); setError(''); setAttempt((current) => current + 1) } }
}
