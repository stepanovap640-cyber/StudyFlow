import { RESET_SENT_MESSAGE, validateResetEmail } from '../utils/recovery.js'

export function createPasswordRecoveryService(auth) {
  return {
    async request(email, redirectTo) {
      const validation = validateResetEmail(email)
      if (validation) throw new Error(validation)
      const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo })
      // Не раскрываем наличие адреса даже при явном ответе сервера о пользователе.
      if (error && !['user_not_found', 'email_not_found', 'email_address_not_found'].includes(error.code)) throw error
      return RESET_SENT_MESSAGE
    },
    async update(password) {
      const { error } = await auth.updateUser({ password })
      if (error) throw error
    },
  }
}
