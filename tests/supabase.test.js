import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { createTasksService, fromTaskRow, toTaskRow } from '../src/services/tasks.js'
import { getErrorMessage } from '../src/utils/errors.js'
import { getTaskSchedule, sortTasks } from '../src/utils/tasks.js'
import { buildMonthGrid, groupTasksByDay } from '../src/utils/calendar.js'
import { buildGanttScale } from '../src/utils/gantt.js'

const row = {
  id: '00000000-0000-4000-8000-000000000001', user_id: 'owner-a',
  title: 'Эссе', subject: 'История', deadline: '2028-03-01',
  deadline_time: '18:30:00', duration_days: 2, priority: 'high', completed: false,
  created_at: '2026-12-05T12:00:00Z',
}
function mockService(responses) {
  const calls = []
  const client = createClient('https://example.supabase.co', 'sb_publishable_test', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (url, options) => {
      calls.push({ url: new URL(url), options })
      const response = responses.shift()
      if (!response) throw new Error('Unexpected request')
      return new Response(JSON.stringify(response.body), {
        status: response.status ?? 200, headers: { 'Content-Type': 'application/json' },
      })
    } },
  })
  return { service: createTasksService(client), calls }
}

test('SQL time keeps HH:MM and leap-day schedule, calendar and Gantt agree', () => {
  const task = fromTaskRow(row)
  assert.equal(task.deadlineTime, '18:30')
  assert.deepEqual(getTaskSchedule(task), {
    startDate: '2028-02-28', startTime: '18:30', endDate: '2028-03-01', endTime: '18:30', durationDays: 2,
  })
  assert.equal(buildMonthGrid('2028-02').daysInMonth, 29)
  assert.equal(groupTasksByDay([task], '2028-02').size, 0)
  assert.equal(groupTasksByDay([task], '2028-03').get('2028-03-01').length, 1)
  const scale = buildGanttScale([task])
  assert.equal(scale.bars[0].width, scale.dayWidth * 2)
})

test('server fields cannot be overridden through form values', () => {
  const result = toTaskRow({ ...fromTaskRow(row), title: ' Эссе ', subject: ' История ',
    user_id: 'owner-b', completed: true, id: 'injected' }, 'owner-a')
  assert.equal(result.user_id, 'owner-a')
  assert.equal(result.title, 'Эссе')
  assert.equal(result.completed, false)
  assert.equal('id' in result, false)
  assert.equal('created_at' in result, false)
})

test('loading fetches next page and scopes all queries to current user', async () => {
  const rows = Array.from({ length: 500 }, (_, index) => ({ ...row, id: String(index).padStart(6, '0') }))
  const { service, calls } = mockService([{ body: rows }, { body: [{ ...row, id: '000500' }] }])
  const tasks = await service.list('owner-a', new AbortController().signal)
  assert.equal(tasks.length, 501)
  assert.equal(calls.length, 2)
  assert.ok(calls.every(call => call.url.searchParams.get('user_id') === 'eq.owner-a'))
  assert.equal(calls[1].url.searchParams.get('id'), 'gt.000499')
})

test('mutations write explicit completed value and scope update/delete by owner and id', async () => {
  const { service, calls } = mockService([{ body: row }, { body: { ...row, completed: true } }, { body: { id: row.id } }])
  await service.add('owner-a', fromTaskRow(row))
  const updated = await service.setCompleted('owner-a', row.id, true)
  assert.equal(updated.completed, true)
  assert.equal(JSON.parse(calls[0].options.body).user_id, 'owner-a')
  assert.deepEqual(JSON.parse(calls[1].options.body), { completed: true })
  assert.equal(await service.remove('owner-a', row.id), row.id)
  for (const call of calls.slice(1)) {
    assert.equal(call.url.searchParams.get('user_id'), 'eq.owner-a')
    assert.equal(call.url.searchParams.get('id'), `eq.${row.id}`)
  }
})

test('denied or missing row is a failure, never a successful mutation', async () => {
  const denied = { code: '42501', message: 'permission denied' }
  const missing = { code: 'PGRST116', message: 'No rows' }
  const { service } = mockService([{ status: 403, body: denied }, { status: 406, body: missing }])
  await assert.rejects(service.list('owner-a', new AbortController().signal), error => error.code === '42501')
  await assert.rejects(service.remove('owner-a', row.id), error => error.code === 'PGRST116')
})

test('sorting preserves active-first, time, priority and does not mutate source', () => {
  const task = fromTaskRow(row)
  const tasks = [{ ...task, id: 'done', completed: true },
    { ...task, id: 'low', priority: 'low' }, { ...task, id: 'high' },
    { ...task, id: 'early', deadlineTime: '10:00' }]
  assert.deepEqual(sortTasks(tasks).map(item => item.id), ['early', 'high', 'low', 'done'])
  assert.equal(tasks[0].id, 'done')
})

test('auth and network errors are translated without exposing server details', () => {
  assert.match(getErrorMessage({ code: 'email_not_confirmed' }), /Подтвердите/)
  assert.match(getErrorMessage({ status: 429 }), /Подождите/)
  assert.match(getErrorMessage(new TypeError('secret server detail')), /интернет/)
  assert.equal(getErrorMessage({ message: 'secret' }, 'Ошибка'), 'Ошибка')
})
