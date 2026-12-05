const MS_PER_DAY = 24 * 60 * 60 * 1000
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/

export const WEEKDAY_LABELS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

const MONTH_NAMES = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь',
]

function pad2(value) {
  return String(value).padStart(2, '0')
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

// Date.UTC()/new Date(year, ...) трактуют годы 0–99 как 1900–1999.
// setUTCFullYear задаёт год напрямую и корректно работает с 0001–0099.
function createUTCDate(year, monthIndex, day) {
  const date = new Date(0)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCFullYear(year, monthIndex, day)
  return date
}

function padYear(year) {
  return String(year).padStart(4, '0')
}

export function parseDateOnly(value) {
  if (typeof value !== 'string') return null

  const match = DATE_PATTERN.exec(value)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const date = createUTCDate(year, month - 1, day)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return { year, month, day }
}

export function toDayNumber(value) {
  const parsed = parseDateOnly(value)
  if (!parsed) return null

  return Math.round(
    createUTCDate(parsed.year, parsed.month - 1, parsed.day).getTime() /
      MS_PER_DAY,
  )
}

export function fromDayNumber(dayNumber) {
  if (!Number.isFinite(dayNumber)) return null

  const date = new Date(Math.round(dayNumber) * MS_PER_DAY)
  const year = date.getUTCFullYear()

  // Формат приложения — четыре цифры года; за пределами 0000–9999
  // возвращаем null вместо строки, которую не примет parseDateOnly().
  if (year < 0 || year > 9999) return null

  return `${padYear(year)}-${pad2(date.getUTCMonth() + 1)}-${pad2(
    date.getUTCDate(),
  )}`
}

export function addDays(value, amount) {
  const dayNumber = toDayNumber(value)
  if (dayNumber === null || !Number.isInteger(amount)) return null

  return fromDayNumber(dayNumber + amount)
}

export function diffDays(from, to) {
  const fromDay = toDayNumber(from)
  const toDay = toDayNumber(to)

  if (fromDay === null || toDay === null) return null
  return toDay - fromDay
}

export function getWeekday(value) {
  const dayNumber = toDayNumber(value)
  if (dayNumber === null) return null

  return new Date(dayNumber * MS_PER_DAY).getUTCDay()
}

export function startOfWeek(value) {
  const dayNumber = toDayNumber(value)
  const weekday = getWeekday(value)

  if (dayNumber === null || weekday === null) return null

  const offset = (weekday + 6) % 7
  return fromDayNumber(dayNumber - offset)
}

export function endOfWeek(value) {
  const weekStart = startOfWeek(value)
  if (!weekStart) return null

  return addDays(weekStart, 6)
}

export function startOfMonth(value) {
  const parsed = parseDateOnly(value)
  if (!parsed) return null

  return `${padYear(parsed.year)}-${pad2(parsed.month)}-01`
}

export function endOfMonth(value) {
  const parsed = parseDateOnly(value)
  if (!parsed) return null

  const date = createUTCDate(parsed.year, parsed.month, 0)
  return `${padYear(date.getUTCFullYear())}-${pad2(
    date.getUTCMonth() + 1,
  )}-${pad2(date.getUTCDate())}`
}

export function getDayOfMonth(value) {
  const parsed = parseDateOnly(value)
  return parsed ? parsed.day : null
}

export function getYear(value) {
  const parsed = parseDateOnly(value)
  return parsed ? parsed.year : null
}

export function formatShortDate(value) {
  const parsed = parseDateOnly(value)
  if (!parsed) return ''

  return `${pad2(parsed.day)}.${pad2(parsed.month)}`
}

export function formatMonthName(value) {
  const parsed = parseDateOnly(value)
  if (!parsed) return ''

  return capitalize(MONTH_NAMES[parsed.month - 1])
}

export function formatMonthTitle(value) {
  const parsed = parseDateOnly(value)
  if (!parsed) return ''

  return `${formatMonthName(value)} ${formatYear(value)}`
}

export function formatYear(value) {
  const parsed = parseDateOnly(value)
  return parsed ? padYear(parsed.year) : ''
}

// Время хранится как локальная строка HH:MM и не переводится в Date/UTC.
export function parseTimeOnly(value) {
  if (typeof value !== 'string') return null

  const match = TIME_PATTERN.exec(value)
  if (!match) return null

  return {
    hours: Number(match[1]),
    minutes: Number(match[2]),
  }
}

export function isValidTime(value) {
  return parseTimeOnly(value) !== null
}

export function timeToMinutes(value) {
  const parsed = parseTimeOnly(value)
  return parsed ? parsed.hours * 60 + parsed.minutes : null
}
