import TaskItem from './TaskItem'
import { EMPTY_MESSAGES, filterTasks, sortTasks } from '../utils/tasks'

export default function TaskList({ tasks, filter, onToggle, onDelete, pendingIds, disabled }) {
  const visibleTasks = filterTasks(sortTasks(tasks), filter)

  if (visibleTasks.length === 0) {
    return (
      <p className="empty-state">{EMPTY_MESSAGES[filter] ?? EMPTY_MESSAGES.all}</p>
    )
  }

  return (
    <ul className="task-list">
      {visibleTasks.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          onToggle={onToggle}
          onDelete={onDelete}
          disabled={disabled || pendingIds?.has(task.id)}
        />
      ))}
    </ul>
  )
}
