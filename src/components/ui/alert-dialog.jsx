import { Button, Theme } from '@radix-ui/themes'
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { forwardRef } from 'react'
import './alert-dialog.css'

function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export const AlertDialog = AlertDialogPrimitive.Root
export const AlertDialogTrigger = AlertDialogPrimitive.Trigger

export const AlertDialogContent = forwardRef(
  function AlertDialogContent({ className, ...props }, ref) {
    return (
      <AlertDialogPrimitive.Portal>
        <Theme appearance="light" accentColor="violet" grayColor="mauve" radius="medium" scaling="100%" panelBackground="solid" className="dialog-theme">
        <AlertDialogPrimitive.Overlay className="alert-dialog__overlay" />
        <AlertDialogPrimitive.Content
          ref={ref}
          className={cn('alert-dialog__content', className)}
          {...props}
        />
        </Theme>
      </AlertDialogPrimitive.Portal>
    )
  },
)

export function AlertDialogHeader({ className, ...props }) {
  return (
    <div className={cn('alert-dialog__header', className)} {...props} />
  )
}

export function AlertDialogFooter({ className, ...props }) {
  return (
    <div className={cn('alert-dialog__footer', className)} {...props} />
  )
}

export const AlertDialogTitle = forwardRef(
  function AlertDialogTitle({ className, ...props }, ref) {
    return (
      <AlertDialogPrimitive.Title
        ref={ref}
        className={cn('alert-dialog__title', className)}
        {...props}
      />
    )
  },
)

export const AlertDialogDescription = forwardRef(
  function AlertDialogDescription({ className, ...props }, ref) {
    return (
      <AlertDialogPrimitive.Description
        ref={ref}
        className={cn('alert-dialog__description', className)}
        {...props}
      />
    )
  },
)

export const AlertDialogAction = forwardRef(
  function AlertDialogAction({ className, ...props }, ref) {
    return (
      <AlertDialogPrimitive.Action asChild><Button color="red" variant="solid"
        ref={ref}
        className={cn('alert-dialog__button alert-dialog__button--danger', className)}
        {...props}
      /></AlertDialogPrimitive.Action>
    )
  },
)

export const AlertDialogCancel = forwardRef(
  function AlertDialogCancel({ className, ...props }, ref) {
    return (
      <AlertDialogPrimitive.Cancel asChild><Button color="gray" variant="soft"
        ref={ref}
        className={cn(
          'alert-dialog__button alert-dialog__button--cancel',
          className,
        )}
        {...props}
      /></AlertDialogPrimitive.Cancel>
    )
  },
)
