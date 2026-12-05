import { Badge, Button, Card, Checkbox } from '@radix-ui/themes'
import {
  PRIORITY_LABELS,
  formatDeadlineDateTime,
  formatDuration,
} from '../utils/tasks'

export default function TaskItem({ task, onToggle, onDelete, disabled = false }) {
  const checkboxId = `task-${task.id}`

  return (
    <Card asChild><li
      className={`task-item${task.completed ? ' task-item--completed' : ''}`}
    >
      <Checkbox size="2"
        id={checkboxId}
        className="task-checkbox"
        checked={task.completed}
        disabled={disabled}
        onCheckedChange={() => onToggle(task.id)}
      />

      <div className="task-body">
        <label className="task-title" htmlFor={checkboxId}>
          {task.title}
        </label>
        <p className="task-meta">
          {task.subject} ·{' '}
          {formatDeadlineDateTime(task.deadline, task.deadlineTime)} ·{' '}
          {formatDuration(task.durationDays)}
        </p>
      </div>

      <Badge variant="soft" className={`priority-badge priority-badge--${task.priority}`}>
        {PRIORITY_LABELS[task.priority] ?? PRIORITY_LABELS.medium}
      </Badge>

      <Button variant="soft" color="red"
        type="button"
        className="button button--danger"
        disabled={disabled}
        onClick={(event) => onDelete(task, event.currentTarget)}
      >
        Удалить
      </Button>
    </li></Card>
  )
}
