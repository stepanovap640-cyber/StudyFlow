import { useEffect, useRef } from 'react'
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

  useEffect(() => {
    if (open) confirmedRef.current = false
  }, [open])

  function handleOpenChange(nextOpen) {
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

  function handleConfirm() {
    if (!task) return
    confirmedRef.current = true
    onConfirm()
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
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить задачу?</AlertDialogTitle>
            <AlertDialogDescription>
              {`Вы уверены, что хотите удалить задачу „${task.title}“? Это действие нельзя отменить`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel ref={cancelRef}>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm}>
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  )
}
