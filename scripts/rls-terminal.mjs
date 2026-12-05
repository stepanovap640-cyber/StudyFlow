import { createInterface } from 'node:readline/promises'
import { emitKeypressEvents } from 'node:readline'

export class SafeAuditError extends Error {}

export async function readEmail(prompt, input = process.stdin, output = process.stdout) {
  const rl = createInterface({ input, output, terminal: true })
  try { return (await rl.question(prompt)).trim() }
  finally { rl.close() }
}

// Собственный короткоживущий raw-ввод: пароль не попадает в readline/history
// и никогда не передаётся потоку вывода. Каждый вопрос восстанавливает TTY.
export function readPassword(prompt, input = process.stdin, output = process.stdout) {
  output.write(prompt)
  const wasRaw = Boolean(input.isRaw)
  return new Promise((resolve, reject) => {
    let value = ''
    const finish = (error) => {
      input.off('keypress', onKey)
      input.setRawMode(wasRaw)
      input.pause()
      output.write('\n')
      if (error) { value = ''; reject(error) }
      else { const result = value; value = ''; resolve(result) }
    }
    const onKey = (text, key = {}) => {
      if (key.ctrl && key.name === 'c') return finish(new SafeAuditError('Ввод отменён.'))
      if (key.name === 'return' || key.name === 'enter') return finish()
      if (key.name === 'backspace') { value = [...value].slice(0, -1).join(''); return }
      const printable = text && [...text].every(char => char.codePointAt(0) >= 32 && char.codePointAt(0) !== 127)
      if (!key.ctrl && !key.meta && printable) value += text
    }
    emitKeypressEvents(input)
    input.setRawMode(true)
    input.on('keypress', onKey)
    input.resume()
  })
}
