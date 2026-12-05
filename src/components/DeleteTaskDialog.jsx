import { useEffect, useRef, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog'

export default function DeleteTaskDialog({
  task,
  open,
  onOpenChange,
  onConfirm,
  returnFocusRef,
  fallbackFocusRef,
}) {
  const cancelRef = useRef(null)
  const confirmedRef = useRef(false)
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) confirmedRef.current = false
  }, [open])

  function handleOpenChange(nextOpen) {
    if (pendingRef.current) return
    setError('')
    onOpenChange(nextOpen)
  }

  function handleCloseAutoFocus(event) {
    event.preventDefault()

    const focusTarget = confirmedRef.current
      ? fallbackFocusRef.current
      : returnFocusRef.current
    const safeTarget = focusTarget?.isConnected
      ? focusTarget
      : fallbackFocusRef.current

    safeTarget?.focus()
  }

  async function handleConfirm(event) {
    event.preventDefault()
    if (!task || pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setError('')
    try {
      const deleted = await onConfirm()
      if (deleted) {
        confirmedRef.current = true
        onOpenChange(false)
      } else setError('Не удалось удалить задачу. Проверьте соединение и попробуйте снова.')
    } finally { pendingRef.current = false; setPending(false) }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      {task && (
        <AlertDialogContent
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            cancelRef.current?.focus()
          }}
          onCloseAutoFocus={handleCloseAutoFocus}
          onPointerDownOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => { if (pendingRef.current) event.preventDefault() }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить задачу?</AlertDialogTitle>
            <AlertDialogDescription>
              {`Вы уверены, что хотите удалить задачу „${task.title}“? Это действие нельзя отменить`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && <p className="form-error" role="alert">{error}</p>}

          <AlertDialogFooter>
            <AlertDialogCancel ref={cancelRef} disabled={pending}>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm} disabled={pending}>
              {pending ? 'Удаляем…' : 'Удалить'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  )
}
