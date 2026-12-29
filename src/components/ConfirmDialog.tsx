import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { ConfirmDialogProps } from './ConfirmDialog.types'

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  badgeLabel,
  loading = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCancelRef = useRef(onCancel)
  const loadingRef = useRef(loading)

  onCancelRef.current = onCancel
  loadingRef.current = loading

  useEffect(() => {
    if (!open) return

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    if (cancelButtonRef.current && !cancelButtonRef.current.disabled) {
      cancelButtonRef.current.focus()
    } else {
      dialogRef.current?.focus()
    }

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = originalOverflow
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus()
      }
      previousFocusRef.current = null
    }
  }, [open])

  useEffect(() => {
    if (!open || !loading) return
    if (!dialogRef.current?.contains(document.activeElement)) {
      dialogRef.current?.focus()
    }
  }, [open, loading])

  useEffect(() => {
    if (!open) return

    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!loadingRef.current) {
          event.preventDefault()
          onCancelRef.current()
        }
        return
      }

      if (event.key !== 'Tab') return

      const dialog = dialogRef.current
      if (!dialog) return

      const focusableElements = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector))

      if (focusableElements.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]
      const activeElement = document.activeElement

      if (!dialog.contains(activeElement)) {
        event.preventDefault()
        ;(event.shiftKey ? lastElement : firstElement).focus()
        return
      }

      if (event.shiftKey && (activeElement === firstElement || activeElement === dialog)) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  if (!open || typeof document === 'undefined') {
    return null
  }

  const isDanger = variant === 'danger'
  const resolvedBadge = badgeLabel ?? (isDanger ? 'CONFIRM DELETE' : 'CONFIRM ACTION')

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      onClick={() => {
        if (!loading) onCancel()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-busy={loading || undefined}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
        className={`card w-full max-w-md relative overflow-hidden space-y-5 bg-white dark:bg-[#111622] shadow-2xl max-h-[88vh] overflow-y-auto focus:outline-none ${
          isDanger
            ? 'border border-red-500/35 dark:border-red-500/40'
            : 'border border-lime-600/35 dark:border-[var(--primary-container)]/40'
        }`}
      >
        <div
          aria-hidden="true"
          className={`absolute top-0 left-0 w-full h-[3px] ${
            isDanger ? 'bg-red-500' : 'bg-[var(--primary-container)]'
          }`}
        />

        <div className="flex items-start justify-between gap-4 pt-1">
          <div className="flex items-start gap-3 min-w-0">
            <div
              aria-hidden="true"
              className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border ${
                isDanger
                  ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/25'
                  : 'bg-lime-500/10 dark:bg-[#D4FF00]/10 text-lime-700 dark:text-[#D4FF00] border-lime-600/25 dark:border-[#D4FF00]/25'
              }`}
            >
              <span className="material-symbols-outlined text-xl">
                {isDanger ? 'delete_forever' : 'help'}
              </span>
            </div>

            <div className="min-w-0">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider border mb-1.5 ${
                  isDanger
                    ? 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25'
                    : 'chip py-0.5 px-2 text-[9px]'
                }`}
              >
                {resolvedBadge}
              </span>
              <h2
                id={titleId}
                className="headline-md text-lg font-black text-slate-900 dark:text-white m-0 tracking-tight"
              >
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            aria-label="Close confirmation dialog"
            onClick={onCancel}
            className="text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white p-2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg transition disabled:opacity-50"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-xl">
              close
            </span>
          </button>
        </div>

        <p
          id={descriptionId}
          className="body-md text-sm text-[var(--on-surface-variant)] m-0 leading-relaxed"
        >
          {description}
        </p>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-950/40 border border-red-900 text-red-300 text-xs"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-white/10">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="btn btn-secondary py-2 px-4 text-xs"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`btn py-2 px-4 text-xs flex items-center justify-center gap-2 ${
              isDanger ? 'btn-danger' : 'btn-primary'
            } ${loading ? 'btn-disabled' : ''}`}
          >
            {loading && (
              <span
                aria-hidden="true"
                className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-current border-t-transparent"
              />
            )}
            <span>{loading ? 'Processing...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
