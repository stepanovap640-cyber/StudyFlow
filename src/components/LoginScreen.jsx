import { Button, Card, TextField } from '@radix-ui/themes'
import { useRef, useState } from 'react'
import { getErrorMessage } from '../utils/errors'

export default function LoginScreen({ onSignIn, onSignUp, onForgotPassword }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [registering, setRegistering] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const submitLock = useRef(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitLock.current) return
    const normalizedEmail = email.trim()
    setError('')
    setNotice('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Введите корректный email.')
      return
    }
    if (!password || (registering && password.length < 8)) {
      setError(registering ? 'Используйте пароль длиной не менее 8 символов.' : 'Введите пароль.')
      return
    }
    submitLock.current = true
    setPending(true)
    try {
      if (registering) {
        const hasSession = await onSignUp(normalizedEmail, password)
        if (!hasSession) {
          setNotice('Проверьте почту: если адрес доступен для регистрации, придёт письмо с подтверждением. Откройте ссылку и войдите в StudyFlow.')
          setRegistering(false)
        }
      } else {
        await onSignIn(normalizedEmail, password)
      }
      setPassword('')
    } catch (failure) {
      setError(getErrorMessage(failure, registering
        ? 'Не удалось зарегистрироваться. Проверьте данные и попробуйте снова.'
        : 'Не удалось войти. Проверьте данные и попробуйте снова.'))
    } finally { submitLock.current = false; setPending(false) }
  }

  return (
    <main className="app login-page">
      <header className="app-header">
        <h1>StudyFlow</h1>
        <p className="app-subtitle">Домашние задания и дедлайны — в одном месте</p>
      </header>
      <Card asChild className="task-form">
        <form onSubmit={handleSubmit} noValidate aria-labelledby="login-heading" aria-busy={pending}>
          <h2 id="login-heading">{registering ? 'Регистрация в StudyFlow' : 'Вход в StudyFlow'}</h2>
          <p className="login-description">{registering ? 'Создайте аккаунт, чтобы сохранять свои задачи.' : 'Войдите, чтобы открыть свои задачи.'}</p>
          <div className="login-fields">
            <div className="form-field">
              <label htmlFor="login">Email</label>
              <TextField.Root id="login" name="email" type="email" size="3" autoComplete="username"
                value={email} onChange={(event) => { setEmail(event.target.value); setError(''); setNotice('') }}
                disabled={pending} required aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} />
            </div>
            <div className="form-field">
              <label htmlFor="password">Пароль</label>
              <TextField.Root id="password" name="password" type="password" size="3"
                autoComplete={registering ? 'new-password' : 'current-password'}
                value={password} onChange={(event) => { setPassword(event.target.value); setError('') }}
                disabled={pending} required aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} />
              {registering && <p className="login-description">Не менее 8 символов.</p>}
            </div>
            {error && <p className="form-error" id="login-error" role="alert">{error}</p>}
            {notice && <p role="status">{notice}</p>}
          </div>
          <Button size="3" type="submit" className="add-button" disabled={pending}>
            {pending ? 'Подождите…' : registering ? 'Зарегистрироваться' : 'Войти'}
          </Button>
          {!registering && <Button type="button" variant="ghost" className="auth-switch" disabled={pending}
            onClick={onForgotPassword}>Забыли пароль?</Button>}
          <Button type="button" variant="ghost" className="auth-switch" disabled={pending}
            onClick={() => { setRegistering(!registering); setError(''); setNotice(''); setPassword('') }}>
            {registering ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
          </Button>
        </form>
      </Card>
    </main>
  )
}
