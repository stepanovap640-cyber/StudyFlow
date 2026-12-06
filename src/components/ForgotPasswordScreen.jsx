import { Button, Card, TextField } from '@radix-ui/themes'
import { useRef, useState } from 'react'
import { getErrorMessage } from '../utils/errors'
import { INVALID_RECOVERY_MESSAGE, RESET_SENT_MESSAGE, validateResetEmail } from '../utils/recovery'

export default function ForgotPasswordScreen({ onRequest, onBack, invalidLink = false }) {
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const lock = useRef(false)

  async function submit(event) {
    event.preventDefault()
    if (lock.current) return
    const validation = validateResetEmail(email)
    setError(validation)
    setSent(false)
    if (validation) return
    lock.current = true
    setPending(true)
    try { await onRequest(email.trim()); setSent(true) }
    catch (failure) { setError(getErrorMessage(failure, 'Не удалось отправить запрос. Попробуйте позже.')) }
    finally { lock.current = false; setPending(false) }
  }

  async function back() {
    if (lock.current) return
    lock.current = true
    setPending(true)
    setError('')
    try { await onBack() }
    catch { setError('Не удалось вернуться к входу. Проверьте соединение и попробуйте снова.') }
    finally { lock.current = false; setPending(false) }
  }

  return (
    <main className="app login-page">
      <header className="app-header">
        <h1>StudyFlow</h1>
        <p className="app-subtitle">Домашние задания и дедлайны — в одном месте</p>
      </header>
      <Card asChild className="task-form">
        <form onSubmit={submit} noValidate aria-labelledby="reset-heading" aria-busy={pending}>
          <h2 id="reset-heading">Восстановление пароля</h2>
          <p className="login-description">Введите email, указанный при регистрации.</p>
          {invalidLink && <p className="form-error" role="alert">{INVALID_RECOVERY_MESSAGE}</p>}
          <div className="login-fields">
            <div className="form-field">
              <label htmlFor="reset-email">Email</label>
              <TextField.Root id="reset-email" name="email" type="email" size="3" autoComplete="email"
                value={email} onChange={(event) => { setEmail(event.target.value); setError(''); setSent(false) }}
                disabled={pending} required aria-invalid={Boolean(error)} aria-describedby={error ? 'reset-error' : undefined} />
            </div>
            {error && <p id="reset-error" className="form-error" role="alert">{error}</p>}
            {sent && <p role="status">{RESET_SENT_MESSAGE}</p>}
          </div>
          <Button size="3" type="submit" className="add-button" disabled={pending}>
            {pending ? 'Подождите…' : 'Отправить письмо'}
          </Button>
          <Button type="button" variant="ghost" className="auth-switch" disabled={pending} onClick={back}>
            Вернуться ко входу
          </Button>
        </form>
      </Card>
    </main>
  )
}
