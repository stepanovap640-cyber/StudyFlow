import assert from 'node:assert/strict'

export function database({ using = true, withCheck = true, unavailable = false, allowAnon = false } = {}) {
  const existing = { id: 'existing-real-task', user_id: 'user-a', subject: 'Real data', title: 'Untouched', completed: false }
  const records = new Map([[existing.id, structuredClone(existing)]])
  const original = structuredClone(existing)
  const users = { A: 'user-a', B: 'user-b' }
  const calls = []
  const request = async ({ actor, method, query, body }) => {
    calls.push({ actor, method, query: structuredClone(query), body: structuredClone(body) })
    if (unavailable) return { status: 503, code: 'unavailable' }
    const uid = users[actor]
    if (actor === 'anon' && !allowAnon) return { status: 401, code: '42501' }
    if (method === 'POST') {
      assert.match(body.subject, /^\[StudyFlow RLS test /)
      assert.notEqual(body.id, existing.id)
      const task = { ...structuredClone(body), user_id: body.user_id ?? uid }
      if (withCheck && task.user_id !== uid) return { status: 403, code: '42501' }
      records.set(task.id, task)
      return { status: 201, data: [structuredClone(task)] }
    }
    assert.match(query.id, /^in\.\(/)
    assert.match(query.subject, /^eq\.\[StudyFlow RLS test /)
    const ids = query.id.slice(4, -1).split(',')
    assert.ok(!ids.includes(existing.id))
    const selected = [...records.values()].filter(row => ids.includes(row.id) &&
      row.subject === query.subject.slice(3) && (!using || row.user_id === uid || (allowAnon && actor === 'anon')))
    if (method === 'GET') return { status: 200, data: structuredClone(selected) }
    if (method === 'PATCH') {
      if (withCheck && selected.some(row => ({ ...row, ...body }).user_id !== uid)) {
        return { status: 403, code: '42501' }
      }
      for (const row of selected) Object.assign(row, body)
      return { status: 200, data: structuredClone(selected) }
    }
    if (method === 'DELETE') {
      for (const row of selected) records.delete(row.id)
      return { status: 200, data: structuredClone(selected) }
    }
    throw new Error('Unsupported method')
  }
  return { request, users, records, original, calls }
}
