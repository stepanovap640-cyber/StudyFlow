import {
  WEEKDAY_LABELS,
  addDays,
  diffDays,
  endOfMonth,
  endOfWeek,
  formatMonthName,
  formatMonthTitle,
  formatShortDate,
  formatYear,
  getDayOfMonth,
  getWeekday,
  getYear,
  startOfMonth,
  startOfWeek,
  timeToMinutes,
} from './dates.js'
import { formatDate, getTaskSchedule } from './tasks.js'

export const GANTT_GRANULARITY = {
  DAY: 'day',
  WEEK: 'week',
  MONTH: 'month',
  YEAR: 'year',
}

export const GANTT_DAY_WIDTH = {
  day: 36,
  week: 8,
  month: 4,
  year: 2,
}

export const GANTT_SCALE_LABELS = {
  day: 'дни',
  week: 'недели',
  month: 'месяцы',
  year: 'годы',
}

export const GANTT_THRESHOLDS = {
  dayMax: 45,
  weekMax: 180,
  monthMax: 3653,
}

export const GANTT_MAX_YEAR_COLUMNS = 1000

export function getGanttGranularity(spanDays) {
  if (spanDays <= GANTT_THRESHOLDS.dayMax) return GANTT_GRANULARITY.DAY
  if (spanDays <= GANTT_THRESHOLDS.weekMax) return GANTT_GRANULARITY.WEEK
  if (spanDays <= GANTT_THRESHOLDS.monthMax) return GANTT_GRANULARITY.MONTH
  return GANTT_GRANULARITY.YEAR
}

function formatYearNumber(year) {
  return String(year).padStart(4, '0')
}

// diffDays() возвращает null за пределами поддерживаемого диапазона дат
// (например, после 9999-12-31). null >= 0 === true, поэтому обычное
// сравнение в while могло зациклиться на последнем годе.
function isWithinRange(cursor, rangeEnd) {
  const remaining = diffDays(cursor, rangeEnd)
  return remaining !== null && remaining >= 0
}

function buildPeriodBands(
  rangeStart,
  rangeEnd,
  granularity,
  dayWidth,
  bandYears,
) {
  const bands = []

  if (granularity === GANTT_GRANULARITY.YEAR) {
    let cursor = rangeStart

    while (isWithinRange(cursor, rangeEnd)) {
      const startYear = getYear(cursor)
      const bucketStartYear = Math.floor(startYear / bandYears) * bandYears
      const bucketEndYear = Math.min(
        bucketStartYear + bandYears - 1,
        getYear(rangeEnd),
      )
      const bandEnd = `${formatYearNumber(bucketEndYear)}-12-31`
      const actualEnd = bandEnd < rangeEnd ? bandEnd : rangeEnd
      const width = (diffDays(cursor, actualEnd) + 1) * dayWidth
      const startLabel = formatYearNumber(startYear)
      const endLabel = formatYearNumber(bucketEndYear)

      bands.push({
        key: `year-band-${bucketStartYear}-${startYear}`,
        label:
          startYear === bucketEndYear
            ? startLabel
            : `${startLabel}–${endLabel}`,
        title:
          startYear === bucketEndYear
            ? startLabel
            : `${startLabel} — ${endLabel}`,
        left: diffDays(rangeStart, cursor) * dayWidth,
        width,
      })

      cursor = addDays(actualEnd, 1)
    }

    return bands
  }

  if (granularity === GANTT_GRANULARITY.MONTH) {
    let cursor = rangeStart

    while (isWithinRange(cursor, rangeEnd)) {
      const year = formatYear(cursor)
      const yearEnd = `${year}-12-31`
      const bandEnd = yearEnd < rangeEnd ? yearEnd : rangeEnd
      const width = (diffDays(cursor, bandEnd) + 1) * dayWidth

      bands.push({
        key: `year-${year}`,
        label: year,
        title: year,
        left: diffDays(rangeStart, cursor) * dayWidth,
        width,
      })

      cursor = addDays(bandEnd, 1)
    }

    return bands
  }

  let cursor = rangeStart

  while (isWithinRange(cursor, rangeEnd)) {
    const monthEnd = endOfMonth(cursor)
    const bandEnd = monthEnd < rangeEnd ? monthEnd : rangeEnd
    const width = (diffDays(cursor, bandEnd) + 1) * dayWidth

    bands.push({
      key: `month-${cursor}`,
      label: formatMonthTitle(cursor),
      title: formatMonthTitle(cursor),
      left: diffDays(rangeStart, cursor) * dayWidth,
      width,
    })

    cursor = addDays(bandEnd, 1)
  }

  return bands
}

function buildColumns(
  rangeStart,
  rangeEnd,
  granularity,
  dayWidth,
  yearsPerColumn,
) {
  const columns = []
  let cursor = rangeStart

  if (granularity === GANTT_GRANULARITY.YEAR) {
    while (isWithinRange(cursor, rangeEnd)) {
      const startYear = getYear(cursor)
      const bucketEndYear = Math.min(
        startYear + yearsPerColumn - 1,
        getYear(rangeEnd),
      )
      const bucketEnd = `${formatYearNumber(bucketEndYear)}-12-31`
      const columnEnd = bucketEnd < rangeEnd ? bucketEnd : rangeEnd
      const startLabel = formatYearNumber(startYear)
      const endLabel = formatYearNumber(bucketEndYear)

      columns.push({
        key: cursor,
        label:
          startYear === bucketEndYear
            ? startLabel
            : `${startLabel}–${endLabel}`,
        subLabel: null,
        title:
          startYear === bucketEndYear
            ? startLabel
            : `${startLabel} — ${endLabel}`,
        left: diffDays(rangeStart, cursor) * dayWidth,
        width: (diffDays(cursor, columnEnd) + 1) * dayWidth,
      })

      cursor = addDays(columnEnd, 1)
    }

    return columns
  }

  if (granularity === GANTT_GRANULARITY.DAY) {
    while (isWithinRange(cursor, rangeEnd)) {
      columns.push({
        key: cursor,
        label: String(getDayOfMonth(cursor)),
        subLabel: WEEKDAY_LABELS[getWeekday(cursor)],
        title: formatDate(cursor),
        left: diffDays(rangeStart, cursor) * dayWidth,
        width: dayWidth,
      })

      cursor = addDays(cursor, 1)
    }

    return columns
  }

  if (granularity === GANTT_GRANULARITY.WEEK) {
    while (isWithinRange(cursor, rangeEnd)) {
      const weekEnd = addDays(cursor, 6)
      const columnEnd = weekEnd < rangeEnd ? weekEnd : rangeEnd

      columns.push({
        key: cursor,
        label: formatShortDate(cursor),
        subLabel: null,
        title: `${formatDate(cursor)} — ${formatDate(columnEnd)}`,
        left: diffDays(rangeStart, cursor) * dayWidth,
        width: (diffDays(cursor, columnEnd) + 1) * dayWidth,
      })

      cursor = addDays(columnEnd, 1)
    }

    return columns
  }

  while (isWithinRange(cursor, rangeEnd)) {
    const monthEnd = endOfMonth(cursor)
    const columnEnd = monthEnd < rangeEnd ? monthEnd : rangeEnd

    columns.push({
      key: cursor,
      label: formatMonthName(cursor),
      subLabel: null,
      title: formatMonthTitle(cursor),
      left: diffDays(rangeStart, cursor) * dayWidth,
      width: (diffDays(cursor, columnEnd) + 1) * dayWidth,
    })

    cursor = addDays(columnEnd, 1)
  }

  return columns
}

export function buildGanttScale(tasks) {
  if (!Array.isArray(tasks) || tasks.length === 0) return null

  const prepared = tasks
    .map((task) => {
      const schedule = getTaskSchedule(task)
      const deadlineIsValid = diffDays(task.deadline, task.deadline) === 0

      if (!schedule || !deadlineIsValid) return null
      return { task, schedule }
    })
    .filter(Boolean)

  if (prepared.length === 0) return null

  const minStart = prepared.reduce(
    (min, item) =>
      item.schedule.startDate < min ? item.schedule.startDate : min,
    prepared[0].schedule.startDate,
  )
  const maxDeadline = prepared.reduce(
    (max, item) =>
      item.schedule.endDate > max ? item.schedule.endDate : max,
    prepared[0].schedule.endDate,
  )

  const rawSpanDays = diffDays(minStart, maxDeadline) + 1
  const granularity = getGanttGranularity(rawSpanDays)

  let rangeStart = minStart
  let rangeEnd = maxDeadline

  if (granularity === GANTT_GRANULARITY.WEEK) {
    rangeStart = startOfWeek(minStart) ?? minStart
    rangeEnd = endOfWeek(maxDeadline) ?? maxDeadline
  } else if (granularity === GANTT_GRANULARITY.MONTH) {
    rangeStart = startOfMonth(minStart) ?? minStart
    rangeEnd = endOfMonth(maxDeadline) ?? maxDeadline
  } else if (granularity === GANTT_GRANULARITY.YEAR) {
    rangeStart = `${formatYear(minStart)}-01-01`
    rangeEnd = `${formatYear(maxDeadline)}-12-31`
  }

  const spanDays = diffDays(rangeStart, rangeEnd) + 1
  const dayWidth = GANTT_DAY_WIDTH[granularity]
  const timelineWidth = spanDays * dayWidth

  const startYear = getYear(minStart)
  const endYear = getYear(maxDeadline)
  const yearCount = endYear - startYear + 1
  const yearsPerColumn =
    granularity === GANTT_GRANULARITY.YEAR
      ? Math.max(1, Math.ceil(yearCount / GANTT_MAX_YEAR_COLUMNS))
      : 1
  const bandYears =
    granularity === GANTT_GRANULARITY.YEAR
      ? yearsPerColumn > 1
        ? 100
        : 10
      : 10

  return {
    granularity,
    dayWidth,
    rangeStart,
    rangeEnd,
    taskRangeStart: minStart,
    taskRangeEnd: maxDeadline,
    spanDays,
    timelineWidth,
    bands: buildPeriodBands(
      rangeStart,
      rangeEnd,
      granularity,
      dayWidth,
      bandYears,
    ),
    columns: buildColumns(
      rangeStart,
      rangeEnd,
      granularity,
      dayWidth,
      yearsPerColumn,
    ),
    bars: prepared.map(({ task, schedule }) => {
      const startFraction =
        (timeToMinutes(schedule.startTime) ?? 0) / (24 * 60)
      const endFraction =
        (timeToMinutes(schedule.endTime) ?? 0) / (24 * 60)
      const startDay = diffDays(rangeStart, schedule.startDate)
      const endDay = diffDays(rangeStart, schedule.endDate)

      return {
        task,
        schedule,
        left: (startDay + startFraction) * dayWidth,
        width:
          (endDay - startDay + endFraction - startFraction) * dayWidth,
      }
    }),
  }
}
