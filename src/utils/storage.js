import { normalizeDeadlineTime, normalizeDurationDays } from './tasks.js'

const STORAGE_NAMESPACE = 'studyflow'
const STORAGE_SUFFIX = 'tasks.v1'

// Ключ хранилища строится в одном месте — задел под mock-авторизацию:
// позже сюда будет передаваться userId, и ключ станет
// "studyflow.<userId>.tasks.v1" без изменения остальной логики.
export function getTasksStorageKey(userId) {
  const prefix = userId ? `${STORAGE_NAMESPACE}.${userId}` : STORAGE_NAMESPACE
  return `${prefix}.${STORAGE_SUFFIX}`
}

export const TASKS_STORAGE_KEY = getTasksStorageKey()

function getStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function isPriority(value) {
  return value === 'low' || value === 'medium' || value === 'high'
}

function normalizeTask(task) {
  if (!task || typeof task !== 'object') return null

  const {
    id,
    title,
    subject,
    deadline,
    priority,
    completed,
    createdAt,
    durationDays,
    deadlineTime,
  } = task

  if (
    typeof id !== 'string' ||
    typeof title !== 'string' ||
    typeof subject !== 'string' ||
    typeof deadline !== 'string'
  ) {
    return null
  }

  if (!id || !title.trim() || !subject.trim() || !deadline) return null

  return {
    id,
    title,
    subject,
    deadline,
    priority: isPriority(priority) ? priority : 'medium',
    completed: Boolean(completed),
    createdAt:
      typeof createdAt === 'string' ? createdAt : new Date().toISOString(),
    durationDays: normalizeDurationDays(durationDays),
    deadlineTime: normalizeDeadlineTime(deadlineTime),
  }
}

export function loadTasks(storageKey = TASKS_STORAGE_KEY) {
  const storage = getStorage()
  if (!storage) return []

  try {
    const raw = storage.getItem(storageKey)
    if (!raw) return []

    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed.map(normalizeTask).filter(Boolean)
  } catch {
    // Битый JSON или недоступный storage: приложение работает в памяти.
    return []
  }
}

export function saveTasks(tasks, storageKey = TASKS_STORAGE_KEY) {
  const storage = getStorage()
  if (!storage) return false

  try {
    storage.setItem(storageKey, JSON.stringify(tasks))
    return true
  } catch {
    // Например, переполнение квоты: состояние остаётся в памяти.
    return false
  }
}
