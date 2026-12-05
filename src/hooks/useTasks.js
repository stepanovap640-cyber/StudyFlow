import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { createTasksService } from '../services/tasks'
import { getErrorMessage } from '../utils/errors'

const service = createTasksService(supabase)

// Planner монтируется с key=user.id: состояния разных аккаунтов не смешиваются.
export function useTasks(userId) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [pendingIds, setPendingIds] = useState(new Set())
  const [adding, setAdding] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const mounted = useRef(false)
  const locks = useRef(new Set())

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)
    let active = true
    service.list(userId, controller.signal).then((nextTasks) => {
      if (active) setTasks(nextTasks)
    }).catch((failure) => {
      if (active) setLoadError(getErrorMessage(failure, 'Не удалось загрузить задачи. Повторите попытку.'))
    }).finally(() => {
      clearTimeout(timeout)
      if (active) setLoading(false)
    })
    return () => { active = false; clearTimeout(timeout); controller.abort() }
  }, [userId, attempt])

  async function mutate(lockId, operation, apply, fallback) {
    if (loading || loadError || locks.current.has(lockId)) return false
    locks.current.add(lockId)
    setError('')
    if (lockId === 'add') setAdding(true)
    else setPendingIds(new Set(locks.current))
    try {
      const result = await operation()
      if (!mounted.current) return false
      setTasks((current) => apply(current, result))
      return true
    } catch (failure) {
      if (mounted.current) setError(getErrorMessage(failure, fallback))
      return false
    } finally {
      locks.current.delete(lockId)
      if (mounted.current) {
        if (lockId === 'add') setAdding(false)
        else setPendingIds(new Set(locks.current))
      }
    }
  }

  function addTask(values) {
    return mutate('add', () => service.add(userId, values),
      (current, task) => [...current, task], 'Не удалось сохранить задачу. Данные формы сохранены; попробуйте снова.')
  }

  function toggleTask(id) {
    const task = tasks.find((item) => item.id === id)
    if (!task) return Promise.resolve(false)
    return mutate(id, () => service.setCompleted(userId, id, !task.completed),
      (current, updated) => current.map((item) => item.id === id ? updated : item),
      'Не удалось изменить статус задачи. Попробуйте снова.')
  }

  function deleteTask(id) {
    return mutate(id, () => service.remove(userId, id),
      (current) => current.filter((task) => task.id !== id),
      'Не удалось удалить задачу. Попробуйте снова.')
  }

  return { tasks, loading, loadError, error, adding, pendingIds, addTask, toggleTask, deleteTask,
    retry: () => { setLoading(true); setLoadError(''); setAttempt((current) => current + 1) } }
}
