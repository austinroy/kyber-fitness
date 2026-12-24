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
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    cancelButtonRef.current?.focus()

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) {
        onCancel()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = originalOverflow
      window.removeEventListener('keydown', handleKeyDown)
      previousFocusRef.current?.focus()
    }
  }, [open, loading, onCancel])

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
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
        className={`card w-full max-w-md relative overflow-hidden space-y-5 bg-white dark:bg-[#111622] shadow-2xl max-h-[88vh] overflow-y-auto ${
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
            className="text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white p-1 rounded-lg transition disabled:opacity-50"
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
