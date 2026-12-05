import { Button, Card, TextField, Select } from '@radix-ui/themes'
import { useState } from 'react'
import { isValidTime } from '../utils/dates'
import {
  DEFAULT_DEADLINE_TIME,
  MAX_DURATION_DAYS,
  MIN_DURATION_DAYS,
  PRIORITIES,
} from '../utils/tasks'

const INITIAL_VALUES = {
  title: '',
  subject: '',
  deadline: '',
  deadlineTime: DEFAULT_DEADLINE_TIME,
  priority: 'medium',
  durationDays: '1',
}

function validate(values) {
  const errors = {}

  if (!values.title.trim()) {
    errors.title = 'Введите название задачи.'
  }

  if (!values.subject.trim()) {
    errors.subject = 'Введите предмет.'
  }

  if (!values.deadline) {
    errors.deadline = 'Выберите дедлайн.'
  }

  if (!isValidTime(values.deadlineTime)) {
    errors.deadlineTime = 'Укажите время в формате ЧЧ:ММ.'
  }

  const duration = Number(values.durationDays)
  if (
    !values.durationDays.trim() ||
    !Number.isInteger(duration) ||
    duration < MIN_DURATION_DAYS ||
    duration > MAX_DURATION_DAYS
  ) {
    errors.durationDays = `Введите целое число от ${MIN_DURATION_DAYS} до ${MAX_DURATION_DAYS}.`
  }

  return errors
}

export default function TaskForm({ onAdd, pending = false, disabled = false }) {
  const [values, setValues] = useState(INITIAL_VALUES)
  const [errors, setErrors] = useState({})

  function handleChange(event) {
    const { name, value } = event.target

    setValues((current) => ({ ...current, [name]: value }))

    setErrors((current) => {
      if (!current[name]) return current

      const next = { ...current }
      delete next[name]
      return next
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending || disabled) return

    const nextErrors = validate(values)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) return

    const saved = await onAdd(values)
    if (saved) setValues(INITIAL_VALUES)
  }

  return (
    <Card asChild className="task-form"><form onSubmit={handleSubmit} noValidate aria-busy={pending}>
      <h2>Добавить задачу</h2>

      <fieldset className="task-form-fields" disabled={pending || disabled}>
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="task-title">Название</label>
          <TextField.Root size="3" variant="surface"
            id="task-title"
            name="title"
            type="text"
            value={values.title}
            onChange={handleChange}
            required
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'task-title-error' : undefined}
          />
          {errors.title && (
            <p className="form-error" id="task-title-error">
              {errors.title}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="task-subject">Предмет</label>
          <TextField.Root size="3" variant="surface"
            id="task-subject"
            name="subject"
            type="text"
            value={values.subject}
            onChange={handleChange}
            required
            aria-invalid={Boolean(errors.subject)}
            aria-describedby={errors.subject ? 'task-subject-error' : undefined}
          />
          {errors.subject && (
            <p className="form-error" id="task-subject-error">
              {errors.subject}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="task-deadline">Дедлайн</label>
          <input
            id="task-deadline"
            name="deadline"
            type="date"
            value={values.deadline}
            onChange={handleChange}
            required
            aria-invalid={Boolean(errors.deadline)}
            aria-describedby={
              errors.deadline ? 'task-deadline-error' : undefined
            }
          />
          {errors.deadline && (
            <p className="form-error" id="task-deadline-error">
              {errors.deadline}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="task-deadline-time">Время дедлайна</label>
          <input
            id="task-deadline-time"
            name="deadlineTime"
            type="time"
            value={values.deadlineTime}
            onChange={handleChange}
            required
            step="60"
            aria-invalid={Boolean(errors.deadlineTime)}
            aria-describedby={
              errors.deadlineTime ? 'task-deadline-time-error' : undefined
            }
          />
          {errors.deadlineTime && (
            <p className="form-error" id="task-deadline-time-error">
              {errors.deadlineTime}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="task-priority">Приоритет</label>
          <Select.Root size="3" name="priority" value={values.priority}
            onValueChange={(value) => handleChange({ target: { name: 'priority', value } })}>
            <Select.Trigger id="task-priority" variant="surface" />
            <Select.Content position="popper">
              {PRIORITIES.map((priority) => (
                <Select.Item key={priority.value} value={priority.value}>{priority.label}</Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </div>

        <div className="form-field">
          <label htmlFor="task-duration">Длительность, дней</label>
          <TextField.Root size="3" variant="surface"
            id="task-duration"
            name="durationDays"
            type="number"
            min={MIN_DURATION_DAYS}
            max={MAX_DURATION_DAYS}
            step="1"
            inputMode="numeric"
            value={values.durationDays}
            onChange={handleChange}
            required
            aria-invalid={Boolean(errors.durationDays)}
            aria-describedby={
              errors.durationDays ? 'task-duration-error' : undefined
            }
          />
          {errors.durationDays && (
            <p className="form-error" id="task-duration-error">
              {errors.durationDays}
            </p>
          )}
        </div>
      </div>
      </fieldset>

      <Button size="3" type="submit" className="add-button" disabled={pending || disabled}>
        {pending ? 'Сохраняем…' : 'Добавить'}
      </Button>
    </form></Card>
  )
}
