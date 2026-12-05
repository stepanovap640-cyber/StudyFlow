import { Button, SegmentedControl } from '@radix-ui/themes'
import { useRef, useState } from 'react'
import CalendarView from './components/CalendarView'
import DeleteTaskDialog from './components/DeleteTaskDialog'
import FilterBar from './components/FilterBar'
import GanttChart from './components/GanttChart'
import TaskForm from './components/TaskForm'
import TaskList from './components/TaskList'
import LoginScreen from './components/LoginScreen'
import { loadDemoSession, saveDemoSession } from './utils/session'
import { useTasks } from './hooks/useTasks'
import { getCurrentMonthKey } from './utils/calendar'

export default function App() {
  const [signedIn, setSignedIn] = useState(loadDemoSession)

  function handleSessionChange(nextSignedIn) {
    saveDemoSession(nextSignedIn)
    setSignedIn(nextSignedIn)
  }

  return signedIn
    ? <Planner onLogout={() => handleSessionChange(false)} />
    : <LoginScreen onLogin={() => handleSessionChange(true)} />
}

function Planner({ onLogout }) {
  const { tasks, addTask, toggleTask, deleteTask } = useTasks()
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

  function handleConfirmDelete() {
    if (!taskToDelete) return
    deleteTask(taskToDelete.id)
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-row">
        <h1>StudyFlow</h1>
        <Button type="button" variant="outline" color="gray" onClick={onLogout}>Выйти</Button>
        </div>
        <p className="app-subtitle">
          Домашние задания и дедлайны — в одном месте
        </p>
      </header>

      <main>
        <TaskForm onAdd={addTask} />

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

          {view === 'list' ? (
            <TaskList
              tasks={tasks}
              filter={filter}
              onToggle={toggleTask}
              onDelete={handleDelete}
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
