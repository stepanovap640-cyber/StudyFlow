import {
  addDays,
  endOfMonth,
  getDayOfMonth,
  getWeekday,
} from './dates.js'
import { normalizeDeadlineTime } from './tasks.js'

const MONTH_PATTERN = /^(\d{4})-(\d{2})$/

export const CALENDAR_WEEKDAYS = [
  'Пн',
  'Вт',
  'Ср',
  'Чт',
  'Пт',
  'Сб',
  'Вс',
]

export const CALENDAR_EMPTY_MESSAGES = {
  all: 'В этом месяце нет задач',
  active: 'В этом месяце нет активных задач',
  completed: 'В этом месяце нет выполненных задач',
}

export function getCurrentMonthKey() {
  const now = new Date()
  const year = String(now.getFullYear()).padStart(4, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')

  return `${year}-${month}`
}

export function shiftMonthKey(monthKey, delta) {
  const match = MONTH_PATTERN.exec(monthKey)
  if (!match || !Number.isInteger(delta)) return null

  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null

  const totalMonths = year * 12 + (month - 1) + delta
  const nextYear = Math.floor(totalMonths / 12)
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1

  if (nextYear < 0 || nextYear > 9999) return null

  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(
    2,
    '0',
  )}`
}

export function buildMonthGrid(monthKey) {
  const match = MONTH_PATTERN.exec(monthKey)
  if (!match) return null

  const firstDate = `${monthKey}-01`
  const lastDate = endOfMonth(firstDate)
  const firstWeekday = getWeekday(firstDate)

  if (!lastDate || firstWeekday === null) return null

  const daysInMonth = getDayOfMonth(lastDate)
  const mondayOffset = (firstWeekday + 6) % 7
  const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7
  const cells = []

  for (let index = 0; index < totalCells; index += 1) {
    const day = index - mondayOffset + 1

    if (day < 1 || day > daysInMonth) {
      cells.push(null)
      continue
    }

    cells.push({
      date: addDays(firstDate, day - 1),
      day,
    })
  }

  const weeks = []
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7))
  }

  return {
    monthKey,
    firstDate,
    lastDate,
    daysInMonth,
    mondayOffset,
    weeks,
  }
}

export function groupTasksByDay(tasks, monthKey) {
  const prefix = `${monthKey}-`
  const tasksByDay = new Map()

  for (const task of tasks) {
    if (typeof task.deadline !== 'string') continue
    if (!task.deadline.startsWith(prefix)) continue

    const dayTasks = tasksByDay.get(task.deadline) ?? []
    dayTasks.push(task)
    tasksByDay.set(task.deadline, dayTasks)
  }

  for (const dayTasks of tasksByDay.values()) {
    dayTasks.sort((a, b) => {
      const aTime = normalizeDeadlineTime(a.deadlineTime)
      const bTime = normalizeDeadlineTime(b.deadlineTime)

      if (aTime !== bTime) return aTime < bTime ? -1 : 1
      if (a.createdAt !== b.createdAt) {
        return a.createdAt < b.createdAt ? -1 : 1
      }

      return 0
    })
  }

  return tasksByDay
}
