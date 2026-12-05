import { Button, IconButton } from '@radix-ui/themes'
import CalendarDay from './CalendarDay'
import {
  CALENDAR_EMPTY_MESSAGES,
  CALENDAR_WEEKDAYS,
  buildMonthGrid,
  getCurrentMonthKey,
  groupTasksByDay,
  shiftMonthKey,
} from '../utils/calendar'
import { filterTasks } from '../utils/tasks'
import { formatMonthTitle } from '../utils/dates'
import './calendar.css'

export default function CalendarView({
  tasks,
  filter,
  monthKey,
  onMonthChange,
}) {
  const grid = buildMonthGrid(monthKey)

  if (!grid) return null

  const visibleTasks = filterTasks(tasks, filter)
  const tasksByDay = groupTasksByDay(visibleTasks, monthKey)
  const monthTaskCount = [...tasksByDay.values()].reduce(
    (total, dayTasks) => total + dayTasks.length,
    0,
  )
  const isEmpty = monthTaskCount === 0
  const previousMonth = shiftMonthKey(monthKey, -1)
  const nextMonth = shiftMonthKey(monthKey, 1)
  const monthTitle = formatMonthTitle(grid.firstDate)
  const emptyMessage =
    CALENDAR_EMPTY_MESSAGES[filter] ?? CALENDAR_EMPTY_MESSAGES.all

  return (
    <div className="calendar">
      <div className="calendar-toolbar">
        <div className="calendar-nav">
          <IconButton variant="outline" color="gray"
            type="button"
            className="calendar-nav__button"
            aria-label="Предыдущий месяц"
            disabled={!previousMonth}
            onClick={() => onMonthChange(previousMonth)}
          >
            ‹
          </IconButton>
          <h2 className="calendar-title" aria-live="polite">
            {monthTitle}
          </h2>
          <IconButton variant="outline" color="gray"
            type="button"
            className="calendar-nav__button"
            aria-label="Следующий месяц"
            disabled={!nextMonth}
            onClick={() => onMonthChange(nextMonth)}
          >
            ›
          </IconButton>
        </div>

        <Button variant="soft"
          type="button"
          className="calendar-today"
          onClick={() => onMonthChange(getCurrentMonthKey())}
        >
          Сегодня
        </Button>
      </div>

      {isEmpty && <p className="calendar-empty">{emptyMessage}</p>}

      <div className="calendar-scroll">
        <table
          className="calendar-grid"
          aria-label={`Календарь дедлайнов на ${monthTitle}`}
        >
          <thead>
            <tr>
              {CALENDAR_WEEKDAYS.map((weekday) => (
                <th key={weekday} scope="col">
                  {weekday}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.weeks.map((week, weekIndex) => (
              <tr key={`${monthKey}-week-${weekIndex}`}>
                {week.map((cell, cellIndex) =>
                  cell ? (
                    <CalendarDay
                      key={`${filter}:${cell.date}`}
                      date={cell.date}
                      day={cell.day}
                      tasks={tasksByDay.get(cell.date) ?? []}
                    />
                  ) : (
                    <td
                      key={`${monthKey}-${weekIndex}-${cellIndex}-empty`}
                      className="calendar-cell calendar-cell--empty"
                      aria-hidden="true"
                    />
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
