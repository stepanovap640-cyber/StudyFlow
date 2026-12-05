export const DEMO_SESSION_KEY = 'studyflow.demo-session.v1'

export function loadDemoSession() {
  try {
    return window.localStorage.getItem(DEMO_SESSION_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveDemoSession(signedIn) {
  try {
    if (signedIn) window.localStorage.setItem(DEMO_SESSION_KEY, 'true')
    else window.localStorage.removeItem(DEMO_SESSION_KEY)
  } catch {
    // При недоступном хранилище вход работает до перезагрузки страницы.
  }
}
