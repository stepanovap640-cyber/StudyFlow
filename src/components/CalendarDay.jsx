import { Button } from '@radix-ui/themes'
import { useState } from 'react'
import {
  PRIORITY_LABELS,
  normalizeDeadlineTime,
} from '../utils/tasks'

export default function CalendarDay({ date, day, tasks }) {
  const [expanded, setExpanded] = useState(false)
  const visibleTasks = expanded ? tasks : tasks.slice(0, 3)
  const hasMore = tasks.length > 3
  const listId = `calendar-tasks-${date}`

  return (
    <td className="calendar-cell">
      <div className="calendar-day-number">{day}</div>

      {tasks.length > 0 && (
        <ul className="calendar-tasks" id={listId}>
          {visibleTasks.map((task) => {
            const priority = PRIORITY_LABELS[task.priority]
              ? task.priority
              : 'medium'
            const priorityLabel = PRIORITY_LABELS[priority]
            const time = normalizeDeadlineTime(task.deadlineTime)

            return (
              <li
                key={task.id}
                className={`calendar-task calendar-task--${priority}${
                  task.completed ? ' calendar-task--completed' : ''
                }`}
              >
                <div className="calendar-task__head">
                  <span className="calendar-task__time">{time}</span>
                  <span
                    className={`calendar-task__priority calendar-task__priority--${priority}`}
                    role="img"
                    aria-label={`Приоритет: ${priorityLabel}`}
                    title={`Приоритет: ${priorityLabel}`}
                  />
                </div>
                <span className="calendar-task__title" title={task.title}>
                  {task.title}
                </span>
                <span className="calendar-task__subject" title={task.subject}>
                  {task.subject}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {hasMore && (
        <Button variant="ghost" size="1"
          type="button"
          className="calendar-more"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? 'Скрыть' : `Ещё ${tasks.length - 3}`}
        </Button>
      )}
    </td>
  )
}
