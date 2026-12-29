export type ConfirmDialogVariant = 'danger' | 'primary'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: ConfirmDialogVariant
  badgeLabel?: string
  loading?: boolean
  error?: string
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}
