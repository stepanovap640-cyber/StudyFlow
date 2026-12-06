export function getErrorMessage(error, fallback = 'Не удалось выполнить действие. Попробуйте ещё раз.') {
  if (error?.code === 'invalid_credentials') return 'Неверный email или пароль.'
  if (error?.code === 'email_not_confirmed') return 'Подтвердите email по ссылке из письма, затем войдите.'
  if (error?.code === 'user_already_exists') return 'Аккаунт уже существует. Попробуйте войти.'
  if (error?.code === 'weak_password') return 'Пароль слишком простой. Используйте более сложный пароль.'
  if (error?.code === 'same_password') return 'Новый пароль должен отличаться от прежнего.'
  if (error?.code === 'otp_expired' || error?.code === 'bad_jwt') return 'Ссылка недействительна или срок её действия истёк. Запросите новую ссылку.'
  if (error?.code === 'signup_disabled') return 'Регистрация сейчас отключена.'
  if (error?.status === 429 || error?.code?.includes('rate_limit')) return 'Слишком много попыток. Подождите и попробуйте снова.'
  if (error?.status === 401 || error?.code === 'refresh_token_not_found' || error?.code === 'session_not_found') return 'Сессия истекла. Войдите снова.'
  if (error?.code === '42501') return 'Нет доступа к задаче. Проверьте вход и попробуйте снова.'
  if (['23514', '22007', '22008'].includes(error?.code)) return 'Проверьте поля задачи: дату, время и длительность.'
  if (['TypeError', 'AuthRetryableFetchError', 'AbortError', 'TimeoutError'].includes(error?.name)) return 'Не удалось связаться с сервером. Проверьте интернет и повторите попытку.'
  return fallback
}
