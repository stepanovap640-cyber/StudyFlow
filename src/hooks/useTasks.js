import { useEffect, useState } from 'react'
import { loadTasks, saveTasks } from '../utils/storage'
import {
  normalizeDeadlineTime,
  normalizeDurationDays,
} from '../utils/tasks'

function createTaskId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function useTasks() {
  const [tasks, setTasks] = useState(loadTasks)

  useEffect(() => {
    saveTasks(tasks)
  }, [tasks])

  function addTask({
    title,
    subject,
    deadline,
    priority,
    durationDays,
    deadlineTime,
  }) {
    const task = {
      id: createTaskId(),
      title: title.trim(),
      subject: subject.trim(),
      deadline,
      priority,
      completed: false,
      createdAt: new Date().toISOString(),
      durationDays: normalizeDurationDays(durationDays),
      deadlineTime: normalizeDeadlineTime(deadlineTime),
    }

    setTasks((current) => [...current, task])
  }

  function toggleTask(id) {
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    )
  }

  function deleteTask(id) {
    setTasks((current) => current.filter((task) => task.id !== id))
  }

  return { tasks, addTask, toggleTask, deleteTask }
}
