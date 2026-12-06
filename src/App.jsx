import { Button, SegmentedControl } from '@radix-ui/themes'
import { useRef, useState } from 'react'
import CalendarView from './components/CalendarView'
import DeleteTaskDialog from './components/DeleteTaskDialog'
import FilterBar from './components/FilterBar'
import GanttChart from './components/GanttChart'
import TaskForm from './components/TaskForm'
import TaskList from './components/TaskList'
import LoginScreen from './components/LoginScreen'
import ForgotPasswordScreen from './components/ForgotPasswordScreen'
import NewPasswordScreen from './components/NewPasswordScreen'
import { useAuth } from './hooks/useAuth'
import { configurationError } from './lib/supabase'
import { useTasks } from './hooks/useTasks'
import { getCurrentMonthKey } from './utils/calendar'

export default function App() {
  const auth = useAuth()
  const [requestRecovery, setRequestRecovery] = useState(false)
  if (auth.loading || configurationError) {
    return (
      <main className="app login-page">
        <header className="app-header"><h1>StudyFlow</h1></header>
        {auth.loading ? <p role="status">Проверяем вход…</p> : (
          <div className="task-form">
            <p className="form-error" role="alert">{configurationError || auth.error}</p>
            {!configurationError && <Button onClick={auth.retry}>Повторить</Button>}
          </div>
        )}
      </main>
    )
  }
  if (auth.recovery === 'ready' || auth.recovery === 'complete') {
    return <NewPasswordScreen complete={auth.recovery === 'complete'}
      onSave={auth.updatePassword} onClose={auth.dismissRecovery} />
  }
  if (auth.recovery === 'invalid' || requestRecovery) {
    return <ForgotPasswordScreen invalidLink={auth.recovery === 'invalid'}
      onRequest={auth.requestPasswordReset} onBack={async () => {
        if (auth.recovery === 'invalid') await auth.dismissRecovery()
        setRequestRecovery(false)
      }} />
  }
  if (auth.recovery === 'pending') {
    return <main className="app login-page"><p role="status">Проверяем ссылку восстановления…</p></main>
  }
  if (!auth.session && auth.error) {
    return <main className="app login-page">
      <header className="app-header"><h1>StudyFlow</h1></header>
      <p className="form-error" role="alert">{auth.error}</p>
      <Button onClick={auth.retry}>Повторить</Button>
    </main>
  }
  return auth.session
    ? <Planner key={auth.session.user.id} userId={auth.session.user.id}
        onLogout={auth.signOut} signingOut={auth.signingOut} authError={auth.error} />
    : <LoginScreen onSignIn={auth.signIn} onSignUp={auth.signUp}
        onForgotPassword={() => setRequestRecovery(true)} />
}

function Planner({ userId, onLogout, signingOut, authError }) {
  const { tasks, loading, loadError, error, adding, pendingIds,
    retry, addTask, toggleTask, deleteTask } = useTasks(userId)
  const [filter, setFilter] = useState('all')
  const [view, setView] = useState('list')
  const [calendarMonth, setCalendarMonth] = useState(getCurrentMonthKey)
  const [taskToDelete, setTaskToDelete] = useState(null)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const deleteTriggerRef = useRef(null)
  const fallbackFocusRef = useRef(null)

  const counts = {
    all: tasks.length,
    active: tasks.filter((task) => !task.completed).length,
    completed: tasks.filter((task) => task.completed).length,
  }

  function handleDelete(task, triggerElement) {
    deleteTriggerRef.current = triggerElement
    setTaskToDelete(task)
    setIsDeleteDialogOpen(true)
  }

  function handleDeleteDialogOpenChange(open) {
    setIsDeleteDialogOpen(open)
  }

  async function handleConfirmDelete() {
    if (!taskToDelete) return false
    return deleteTask(taskToDelete.id)
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-row">
        <h1>StudyFlow</h1>
        <Button type="button" variant="outline" color="gray" disabled={signingOut} onClick={onLogout}>
          {signingOut ? 'Выходим…' : 'Выйти'}
        </Button>
        </div>
        <p className="app-subtitle">
          Домашние задания и дедлайны — в одном месте
        </p>
      </header>

      <main>
        {authError && <p className="form-error" role="alert">{authError}</p>}
        <TaskForm onAdd={addTask} pending={adding} disabled={loading || Boolean(loadError) || signingOut} />
        {error && <p className="form-error" role="alert">{error}</p>}

        <section className="tasks-section" aria-label="Задачи">
          <div className="tasks-controls">
            <FilterBar
              filter={filter}
              counts={counts}
              onChange={setFilter}
              firstButtonRef={fallbackFocusRef}
            />

            <div className="view-switch-scroll">
              <SegmentedControl.Root className="view-switch" size="2" value={view} onValueChange={setView} aria-label="Представление задач">
                <SegmentedControl.Item value="list">Список</SegmentedControl.Item>
                <SegmentedControl.Item value="gantt">Диаграмма Ганта</SegmentedControl.Item>
                <SegmentedControl.Item value="calendar">Календарь</SegmentedControl.Item>
              </SegmentedControl.Root>
            </div>
          </div>

          {loading ? <p role="status">Загрузка задач…</p> : loadError ? (
            <div>
              <p className="form-error" role="alert">{loadError}</p>
              <Button type="button" variant="outline" onClick={retry}>Повторить загрузку</Button>
            </div>
          ) : view === 'list' ? (
            <TaskList
              tasks={tasks}
              filter={filter}
              onToggle={toggleTask}
              onDelete={handleDelete}
              pendingIds={pendingIds}
              disabled={signingOut}
            />
          ) : view === 'gantt' ? (
            <GanttChart tasks={tasks} filter={filter} />
          ) : (
            <CalendarView
              tasks={tasks}
              filter={filter}
              monthKey={calendarMonth}
              onMonthChange={setCalendarMonth}
            />
          )}
        </section>
      </main>

      <DeleteTaskDialog
        task={taskToDelete}
        open={isDeleteDialogOpen}
        onOpenChange={handleDeleteDialogOpenChange}
        onConfirm={handleConfirmDelete}
        returnFocusRef={deleteTriggerRef}
        fallbackFocusRef={fallbackFocusRef}
      />
    </div>
  )
}
