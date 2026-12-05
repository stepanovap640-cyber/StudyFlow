import { randomUUID } from 'node:crypto'
import { SafeAuditError } from './rls-terminal.mjs'
import { httpProblem } from './rls-http.mjs'

// request использует Data API напрямую, без клиентского фильтра владельца.
// Для всех операций область ограничена исключительно фикстурами этого запуска.
export async function auditIsolation({ request, users, log = console.log }) {
  const marker = `[StudyFlow RLS test ${randomUUID()}]`
  log(`Fixture marker: ${marker}`)
  const fixtures = new Map()
  const failures = []
  let passed = 0
  let cleanupPassed = false
  let checkNumber = 0
  let responses = []
  const columns = 'id,user_id,title,subject,completed'
  const allocate = (owner, suffix) => {
    const task = { id: randomUUID(), user_id: owner, title: `${marker} ${suffix}`,
      subject: marker, deadline: '2099-12-31', deadline_time: '18:30',
      duration_days: 2, priority: 'medium', completed: false }
    fixtures.set(task.id, task)
    return task
  }
  const ownA = allocate(users.A, 'A'), ownB = allocate(users.B, 'B')
  const allIds = () => [...fixtures.keys()]
  async function call(actor, method, ids, body) {
    if (!ids.length || ids.some(id => !fixtures.has(id))) throw new Error('Unsafe fixture scope')
    if (method === 'POST' && (!body || !fixtures.has(body.id) || body.subject !== marker)) {
      throw new Error('Unsafe insert scope')
    }
    const result = await request({ actor, method, body, query: method === 'POST' ? { select: columns } : {
      select: columns, id: `in.(${ids.join(',')})`, subject: `eq.${marker}`,
    } })
    responses.push(result.status)
    return result
  }
  const rowsOk = r => r.status === 200 && Array.isArray(r.data)
  const denied = r => [401, 403].includes(r.status) && r.code === '42501'
  // Невалидная сессия или 5xx не считаются успешной проверкой RLS.
  const blocked = (r, anonymous = false) =>
    (rowsOk(r) && r.data.length === 0) ||
    (r.status === 403 && r.code === '42501') || (anonymous && denied(r))
  async function unchanged(task) {
    const actor = task.user_id === users.A ? 'A' : 'B'
    const r = await call(actor, 'GET', [task.id])
    return rowsOk(r) && r.data.length === 1 &&
      ['id', 'user_id', 'title', 'subject', 'completed'].every(key => r.data[0][key] === task[key])
  }
  async function check(label, run) {
    checkNumber += 1
    log(`RUN [${checkNumber}/28] ${label}`)
    responses = []
    let ok = false
    let reason = ''
    try { ok = await run() }
    catch (error) {
      reason = error instanceof SafeAuditError ? error.message : 'не удалось выполнить запрос; подробности скрыты'
    }
    if (ok) { passed += 1; log(`PASS ${label}`) }
    else {
      failures.push(label)
      const details = reason || [...new Set(responses)].map(httpProblem).join('; ') || 'неожиданный результат'
      log(`FAIL ${label}: ${details}`)
    }
    return ok
  }
  try {
    for (const [actor, task] of [['A', ownA], ['B', ownB]]) {
      const created = await check(`${actor}: create own task`, async () => {
        const r = await call(actor, 'POST', [task.id], task)
        return r.status === 201 && Array.isArray(r.data) && r.data.length === 1 &&
          r.data[0].id === task.id && r.data[0].user_id === users[actor]
      })
      if (!created) throw new Error('Fixture setup failed')
      await check(`${actor}: read own task`, () => unchanged(task))
      await check(`${actor}: update own task`, async () => {
        const r = await call(actor, 'PATCH', [task.id], { completed: true })
        task.completed = true
        return rowsOk(r) && r.data.length === 1 && await unchanged(task)
      })
      const implicit = allocate(users[actor], `${actor} default owner`)
      await check(`${actor}: default user_id is current user`, async () => {
        const { user_id: _owner, ...payload } = implicit
        const r = await call(actor, 'POST', [implicit.id], payload)
        return r.status === 201 && Array.isArray(r.data) && r.data.length === 1 &&
          r.data[0].user_id === users[actor] && await unchanged(implicit)
      })
    }
    for (const [attacker, victim, own] of [['A', ownB, ownA], ['B', ownA, ownB]]) {
      await check(`${attacker}: read cannot reveal other owner`, async () => {
        const r = await call(attacker, 'GET', [victim.id])
        return blocked(r) && await unchanged(victim)
      })
      await check(`${attacker}: query without owner filter hides other rows`, async () => {
        const r = await call(attacker, 'GET', [ownA.id, ownB.id])
        return rowsOk(r) && r.data.length === 1 && r.data[0].id === own.id
      })
      const spoof = allocate(victim.user_id, `${attacker} spoof owner`)
      await check(`${attacker}: INSERT with another user_id rejected`, async () => {
        const r = await call(attacker, 'POST', [spoof.id], spoof)
        const victimActor = attacker === 'A' ? 'B' : 'A'
        const stored = await call(victimActor, 'GET', [spoof.id])
        return r.status === 403 && r.code === '42501' && rowsOk(stored) && stored.data.length === 0
      })
      await check(`${attacker}: UPDATE of foreign task blocked`, async () => {
        const r = await call(attacker, 'PATCH', [victim.id], { title: `${marker} attack` })
        return blocked(r) && await unchanged(victim)
      })
      await check(`${attacker}: changing own user_id rejected`, async () => {
        const r = await call(attacker, 'PATCH', [own.id], { user_id: victim.user_id })
        return blocked(r) && await unchanged(own)
      })
      await check(`${attacker}: taking foreign ownership rejected`, async () => {
        const r = await call(attacker, 'PATCH', [victim.id], { user_id: own.user_id })
        return blocked(r) && await unchanged(victim)
      })
      await check(`${attacker}: DELETE of foreign task blocked`, async () => {
        const r = await call(attacker, 'DELETE', [victim.id])
        return blocked(r) && await unchanged(victim)
      })
    }
    await check('Anon: read blocked', async () => blocked(await call('anon', 'GET', [ownA.id, ownB.id]), true))
    const anonTask = allocate(users.A, 'anonymous insert')
    await check('Anon: INSERT blocked', async () => {
      const r = await call('anon', 'POST', [anonTask.id], anonTask)
      const stored = await call('A', 'GET', [anonTask.id])
      return denied(r) && rowsOk(stored) && stored.data.length === 0
    })
    await check('Anon: UPDATE blocked', async () => {
      const r = await call('anon', 'PATCH', [ownA.id], { completed: false })
      return blocked(r, true) && await unchanged(ownA)
    })
    await check('Anon: DELETE blocked', async () => {
      const r = await call('anon', 'DELETE', [ownB.id])
      return blocked(r, true) && await unchanged(ownB)
    })
    for (const [actor, task] of [['A', ownA], ['B', ownB]]) {
      await check(`${actor}: DELETE own task allowed`, async () => {
        const r = await call(actor, 'DELETE', [task.id])
        const after = await call(actor, 'GET', [task.id])
        return rowsOk(r) && r.data.length === 1 && r.data[0].id === task.id &&
          rowsOk(after) && after.data.length === 0
      })
    }
  } catch {
    if (!failures.length) failures.push('Audit interrupted')
  } finally {
    log('Этап 5/6: удаление тестовых фикстур и проверка очистки.')
    // Даже при дефекте RLS фикстура могла сменить владельца: чистим обеими сессиями.
    let clean = true
    for (const actor of ['A', 'B']) {
      log(`Очистка: DELETE аккаунтом ${actor}…`)
      try {
        const r = await call(actor, 'DELETE', allIds())
        if (!rowsOk(r)) { clean = false; log(`WARN Очистка ${actor}: ${httpProblem(r.status)}.`) }
      } catch (error) {
        clean = false
        log(`WARN Очистка ${actor}: ${error instanceof SafeAuditError ? error.message : 'ошибка запроса'}`)
      }
    }
    for (const actor of ['A', 'B']) {
      log(`Очистка: проверка отсутствия фикстур аккаунтом ${actor}…`)
      try {
        const r = await call(actor, 'GET', allIds())
        if (!rowsOk(r) || r.data.length !== 0) { clean = false; log(`WARN Проверка очистки ${actor}: ${httpProblem(r.status)}.`) }
      } catch (error) {
        clean = false
        log(`WARN Проверка очистки ${actor}: ${error instanceof SafeAuditError ? error.message : 'ошибка запроса'}`)
      }
    }
    cleanupPassed = clean
    if (!clean) { failures.push('Fixture cleanup'); log('FAIL Fixture cleanup; manual review required') }
    else log('PASS Fixture cleanup')
  }
  return { passed, failures, cleanupPassed, fixtureMarker: marker }
}
