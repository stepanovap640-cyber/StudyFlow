import { Button, Card, TextField } from '@radix-ui/themes'
import { useRef, useState } from 'react'
import { getErrorMessage } from '../utils/errors'
import { validateNewPassword } from '../utils/recovery'

export default function NewPasswordScreen({ complete, onSave, onClose }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const lock = useRef(false)

  async function submit(event) {
    event.preventDefault()
    if (lock.current) return
    const validation = validateNewPassword(password, confirmation)
    setError(validation)
    if (validation) return
    lock.current = true
    setPending(true)
    try {
      await onSave(password)
      setPassword('')
      setConfirmation('')
    } catch (failure) { setError(getErrorMessage(failure, 'Не удалось изменить пароль. Попробуйте ещё раз.')) }
    finally { lock.current = false; setPending(false) }
  }

  async function close() {
    if (lock.current) return
    lock.current = true
    setPending(true)
    setError('')
    try { await onClose() }
    catch { setError('Не удалось завершить восстановление. Проверьте соединение и повторите попытку.') }
    finally { lock.current = false; setPending(false) }
  }

  return (
    <main className="app login-page">
      <header className="app-header">
        <h1>StudyFlow</h1>
        <p className="app-subtitle">Домашние задания и дедлайны — в одном месте</p>
      </header>
      <Card asChild className="task-form">
        <form onSubmit={submit} noValidate aria-labelledby="new-password-heading" aria-busy={pending}>
          <h2 id="new-password-heading">{complete ? 'Пароль изменён' : 'Новый пароль'}</h2>
          {complete ? <p role="status">Пароль успешно обновлён. Используйте новый пароль при следующем входе.</p> : (
            <>
              <p className="login-description">Укажите новый пароль длиной не менее 8 символов.</p>
              <div className="login-fields">
                <div className="form-field">
                  <label htmlFor="new-password">Новый пароль</label>
                  <TextField.Root id="new-password" name="password" type="password" autoComplete="new-password" size="3"
                    value={password} onChange={(event) => { setPassword(event.target.value); setError('') }}
                    disabled={pending} required aria-invalid={Boolean(error)} aria-describedby={error ? 'new-password-error' : undefined} />
                </div>
                <div className="form-field">
                  <label htmlFor="confirm-password">Повторите пароль</label>
                  <TextField.Root id="confirm-password" name="confirmation" type="password" autoComplete="new-password" size="3"
                    value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError('') }}
                    disabled={pending} required aria-invalid={Boolean(error)} aria-describedby={error ? 'new-password-error' : undefined} />
                </div>
              </div>
            </>
          )}
          {error && <p id="new-password-error" className="form-error" role="alert">{error}</p>}
          {!complete && <Button size="3" type="submit" className="add-button" disabled={pending}>
            {pending ? 'Сохраняем…' : 'Сохранить пароль'}
          </Button>}
          <Button type="button" variant={complete ? 'solid' : 'ghost'} size={complete ? '3' : '2'}
            className={complete ? 'add-button' : 'auth-switch'} disabled={pending} onClick={close}>
            {complete ? 'Открыть StudyFlow' : 'Отмена и выход'}
          </Button>
        </form>
      </Card>
    </main>
  )
}
