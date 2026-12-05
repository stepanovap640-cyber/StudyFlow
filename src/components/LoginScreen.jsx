import { Button, Card, TextField } from '@radix-ui/themes'
import { useState } from 'react'

export default function LoginScreen({ onLogin }) {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    if (login !== 'student' || password !== 'demo123') {
      setError('Неверный логин или пароль.')
      return
    }
    onLogin()
  }

  function clearError() {
    setError('')
  }

  return (
    <main className="app login-page">
      <header className="app-header">
        <h1>StudyFlow</h1>
        <p className="app-subtitle">Домашние задания и дедлайны — в одном месте</p>
      </header>
      <Card asChild className="task-form">
        <form onSubmit={handleSubmit} noValidate aria-labelledby="login-heading">
          <h2 id="login-heading">Вход в StudyFlow</h2>
          <p className="login-description">Учебный демо-вход. Логин: student · Пароль: demo123</p>
          <div className="login-fields">
            <div className="form-field">
              <label htmlFor="login">Логин</label>
              <TextField.Root id="login" name="username" size="3" autoComplete="username"
                value={login} onChange={(event) => { setLogin(event.target.value); clearError() }}
                required aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} />
            </div>
            <div className="form-field">
              <label htmlFor="password">Пароль</label>
              <TextField.Root id="password" name="password" type="password" size="3" autoComplete="current-password"
                value={password} onChange={(event) => { setPassword(event.target.value); clearError() }}
                required aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} />
            </div>
            {error && <p className="form-error" id="login-error" role="alert">{error}</p>}
          </div>
          <Button size="3" type="submit" className="add-button">Войти</Button>
        </form>
      </Card>
    </main>
  )
}
