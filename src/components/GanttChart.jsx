import { GANTT_SCALE_LABELS, buildGanttScale } from '../utils/gantt'
import {
  EMPTY_MESSAGES,
  PRIORITIES,
  filterTasks,
  formatDate,
  formatDuration,
  formatScheduleRange,
  sortTasks,
} from '../utils/tasks'

export default function GanttChart({ tasks, filter }) {
  const visibleTasks = filterTasks(sortTasks(tasks), filter)

  if (visibleTasks.length === 0) {
    return (
      <p className="empty-state">
        {EMPTY_MESSAGES[filter] ?? EMPTY_MESSAGES.all}
      </p>
    )
  }

  const scale = buildGanttScale(visibleTasks)

  if (!scale) {
    return (
      <p className="empty-state">
        {EMPTY_MESSAGES[filter] ?? EMPTY_MESSAGES.all}
      </p>
    )
  }

  return (
    <div className="gantt">
      <div className="gantt-legend" aria-label="Обозначения на диаграмме">
        {PRIORITIES.map(({ value, label }) => (
          <span className="gantt-legend-item" key={value}>
            <span
              className={`gantt-swatch gantt-swatch--${value}`}
              aria-hidden="true"
            />
            {label}
          </span>
        ))}

        <span className="gantt-legend-item">
          <span
            className="gantt-swatch gantt-swatch--completed"
            aria-hidden="true"
          />
          Выполнено
        </span>

        <span className="gantt-scale-note">
          Период: {formatDate(scale.taskRangeStart)}
          {scale.taskRangeStart !== scale.taskRangeEnd
            ? ` — ${formatDate(scale.taskRangeEnd)}`
            : ''}
          {' · шкала: '}
          {GANTT_SCALE_LABELS[scale.granularity]}
        </span>
      </div>

      <div className="gantt-scroll">
        <div className="gantt-inner">
          <div className="gantt-header">
            <div className="gantt-label gantt-label--header">Задача</div>

            <div
              className="gantt-header-timeline"
              style={{ width: scale.timelineWidth }}
              aria-hidden="true"
            >
              {scale.bands.map((band) => (
                <div
                  key={band.key}
                  className="gantt-period"
                  style={{ left: band.left, width: band.width }}
                  title={band.title}
                >
                  {band.width >= 48 ? band.label : ''}
                </div>
              ))}

              {scale.columns.map((column) => (
                <div
                  key={column.key}
                  className="gantt-tick"
                  style={{ left: column.left, width: column.width }}
                  title={column.title}
                >
                  <span className="gantt-tick-label">{column.label}</span>
                  {column.subLabel && (
                    <span className="gantt-tick-sub">{column.subLabel}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="gantt-body">
            <div
              className="gantt-lines"
              style={{ width: scale.timelineWidth }}
              aria-hidden="true"
            >
              {scale.columns.map((column) => (
                <span
                  key={column.key}
                  className="gantt-line"
                  style={{ left: column.left }}
                />
              ))}
            </div>

            {scale.bars.map(({ task, schedule, left, width }) => {
              const rangeLabel = formatScheduleRange(schedule)
              const completionLabel = task.completed ? ', выполнено' : ''

              return (
                <div className="gantt-row" key={task.id}>
                  <div className="gantt-label" title={rangeLabel}>
                    <span
                      className={`gantt-task-title${
                        task.completed ? ' gantt-task-title--completed' : ''
                      }`}
                      title={task.title}
                    >
                      {task.title}
                    </span>
                    <span className="gantt-task-subject" title={task.subject}>
                      {task.subject}
                    </span>
                  </div>

                  <div
                    className="gantt-lane"
                    style={{ width: scale.timelineWidth }}
                  >
                    <div
                      className={`gantt-bar gantt-bar--${task.priority}${
                        task.completed ? ' gantt-bar--completed' : ''
                      }`}
                      style={{ left, width }}
                      role="img"
                      aria-label={`${task.title}, ${
                        task.subject
                      }: ${rangeLabel}, ${formatDuration(
                        task.durationDays,
                      )}${completionLabel}`}
                      title={`${task.title}: ${rangeLabel}, ${formatDuration(
                        task.durationDays,
                      )}${completionLabel}`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
