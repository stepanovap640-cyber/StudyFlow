import { normalizeDeadlineTime, normalizeDurationDays } from '../utils/tasks.js'

const COLUMNS = 'id,user_id,title,subject,deadline,deadline_time,duration_days,priority,completed,created_at'
const PAGE_SIZE = 500

export function fromTaskRow(row) {
  return {
    id: row.id, title: row.title, subject: row.subject, deadline: row.deadline,
    deadlineTime: normalizeDeadlineTime(row.deadline_time?.slice(0, 5)),
    durationDays: normalizeDurationDays(row.duration_days),
    priority: row.priority, completed: row.completed, createdAt: row.created_at,
  }
}

export function toTaskRow(values, userId) {
  return {
    user_id: userId, title: values.title.trim(), subject: values.subject.trim(),
    deadline: values.deadline, deadline_time: normalizeDeadlineTime(values.deadlineTime),
    duration_days: normalizeDurationDays(values.durationDays),
    priority: values.priority, completed: false,
  }
}

export function createTasksService(client) {
  return {
    async list(userId, signal) {
      const tasks = []
      let lastId = null
      // Несколько страниц: Data API по умолчанию ограничивает размер ответа.
      while (true) {
        let query = client.from('tasks').select(COLUMNS).eq('user_id', userId)
          .order('id').limit(PAGE_SIZE).abortSignal(signal)
        if (lastId) query = query.gt('id', lastId)
        const { data, error } = await query
        if (error) throw error
        tasks.push(...data.map(fromTaskRow))
        if (data.length < PAGE_SIZE) return tasks
        lastId = data.at(-1).id
      }
    },
    async add(userId, values) {
      const { data, error } = await client.from('tasks').insert(toTaskRow(values, userId))
        .select(COLUMNS).single()
      if (error) throw error
      return fromTaskRow(data)
    },
    async setCompleted(userId, id, completed) {
      const { data, error } = await client.from('tasks').update({ completed })
        .eq('user_id', userId).eq('id', id).select(COLUMNS).single()
      if (error) throw error
      return fromTaskRow(data)
    },
    async remove(userId, id) {
      const { data, error } = await client.from('tasks').delete()
        .eq('user_id', userId).eq('id', id).select('id').single()
      if (error) throw error
      return data.id
    },
  }
}
