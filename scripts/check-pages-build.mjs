import { readFile, access } from 'node:fs/promises'
import { resolve, sep } from 'node:path'

const base = '/StudyFlow/'
const output = resolve('dist')
try {
  const html = await readFile(resolve(output, 'index.html'), 'utf8')
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map(match => match[1]).filter(value => !value.startsWith('data:'))
  if (!assets.length) throw new Error('В сборке не найдены ссылки на ресурсы.')
  for (const asset of assets) {
    if (!asset.startsWith(base)) throw new Error('Ресурс сборки находится вне /StudyFlow/.')
    const path = resolve(output, decodeURIComponent(asset.slice(base.length)))
    if (!path.startsWith(output + sep)) throw new Error('Недопустимый путь ресурса сборки.')
    await access(path)
  }
  console.log('PASS Ресурсы сборки существуют и используют /StudyFlow/.')
} catch {
  console.error('Ошибка сборки Pages: проверьте DEPLOY_BASE_PATH=/StudyFlow/ и файлы dist.')
  process.exitCode = 1
}
