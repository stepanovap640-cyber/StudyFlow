import { addDays, isValidTime } from './dates.js'

export const DEFAULT_DURATION_DAYS = 1
export const MIN_DURATION_DAYS = 1
export const MAX_DURATION_DAYS = 365
export const DEFAULT_DEADLINE_TIME = '23:59'

export const EMPTY_MESSAGES = {
  all: 'Задач пока нет',
  active: 'Нет активных задач',
  completed: 'Нет выполненных задач',
}

export const PRIORITIES = [
  { value: 'low', label: 'Низкий' },
  { value: 'medium', label: 'Средний' },
  { value: 'high', label: 'Высокий' },
]

export const PRIORITY_LABELS = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
}

const PRIORITY_RANK = {
  high: 0,
  medium: 1,
  low: 2,
}

export const FILTERS = [
  { value: 'all', label: 'Все' },
  { value: 'active', label: 'Активные' },
  { value: 'completed', label: 'Выполненные' },
]

const DURATION_PLURALS = {
  one: 'день',
  few: 'дня',
  many: 'дней',
  other: 'дня',
}

const durationPluralRules = new Intl.PluralRules('ru-RU')

function priorityRank(priority) {
  return PRIORITY_RANK[priority] ?? PRIORITY_RANK.medium
}

export function normalizeDurationDays(value) {
  const duration = Number(value)

  if (
    !Number.isFinite(duration) ||
    !Number.isInteger(duration) ||
    duration < MIN_DURATION_DAYS
  ) {
    return DEFAULT_DURATION_DAYS
  }

  return Math.min(duration, MAX_DURATION_DAYS)
}

export function formatDuration(days) {
  const duration = normalizeDurationDays(days)
  return `${duration} ${DURATION_PLURALS[durationPluralRules.select(duration)]}`
}

export function normalizeDeadlineTime(value) {
  return isValidTime(value) ? value : DEFAULT_DEADLINE_TIME
}

// Начало — дедлайн минус durationDays календарных дней.
// Время — локальное wall-clock; миллисекунды и UTC не используются.
export function getTaskSchedule(task) {
  const durationDays = normalizeDurationDays(task.durationDays)
  const deadlineTime = normalizeDeadlineTime(task.deadlineTime)
  const startDate = addDays(task.deadline, -durationDays)

  if (!startDate) return null

  return {
    startDate,
    startTime: deadlineTime,
    endDate: task.deadline,
    endTime: deadlineTime,
    durationDays,
  }
}

export function getTaskStartDate(task) {
  return getTaskSchedule(task)?.startDate ?? null
}

// Активные выше выполненных; внутри группы — дедлайн по возрастанию,
// затем время дедлайна, затем приоритет high → low, затем createdAt.
export function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1
    }

    if (a.deadline !== b.deadline) {
      return a.deadline < b.deadline ? -1 : 1
    }

    const aTime = normalizeDeadlineTime(a.deadlineTime)
    const bTime = normalizeDeadlineTime(b.deadlineTime)
    if (aTime !== bTime) return aTime < bTime ? -1 : 1

    const rankDiff = priorityRank(a.priority) - priorityRank(b.priority)
    if (rankDiff !== 0) return rankDiff

    if (a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? -1 : 1
    }

    return 0
  })
}

export function filterTasks(tasks, filter) {
  if (filter === 'active') {
    return tasks.filter((task) => !task.completed)
  }

  if (filter === 'completed') {
    return tasks.filter((task) => task.completed)
  }

  return tasks
}

// "2026-11-20" → "20.11.2026" без разбора через Date,
// чтобы дата не сдвигалась из-за часового пояса.
export function formatDate(deadline) {
  if (typeof deadline !== 'string') return ''

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadline)
  if (!match) return deadline

  const [, year, month, day] = match
  return `${day}.${month}.${year}`
}

export function formatDeadlineDateTime(deadline, deadlineTime) {
  return `${formatDate(deadline)}, ${normalizeDeadlineTime(deadlineTime)}`
}

export function formatScheduleRange(schedule) {
  if (!schedule) return ''

  return `${formatDeadlineDateTime(
    schedule.startDate,
    schedule.startTime,
  )} — ${formatDeadlineDateTime(schedule.endDate, schedule.endTime)}`
}
