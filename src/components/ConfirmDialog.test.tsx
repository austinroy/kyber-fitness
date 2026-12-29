import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ConfirmDialog from './ConfirmDialog'

describe('ConfirmDialog', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('does not render when closed', () => {
    render(
      <ConfirmDialog
        open={false}
        title="Delete Workout"
        description="This cannot be undone."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('renders dialog content and triggers onConfirm and onCancel', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()

    render(
      <ConfirmDialog
        open={true}
        title="Delete Workout"
        description="Are you sure you want to delete this workout?"
        confirmLabel="Delete Workout"
        cancelLabel="Keep Workout"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )

    expect(screen.getByRole('alertdialog')).toBeTruthy()
    expect(screen.getByText('Are you sure you want to delete this workout?')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Delete Workout' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Keep Workout' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('closes on Escape key when not loading', () => {
    const onCancel = vi.fn()

    render(
      <ConfirmDialog
        open={true}
        title="Delete Entry"
        description="This cannot be undone."
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    )

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('traps Tab and Shift+Tab focus within the dialog', () => {
    render(
      <ConfirmDialog
        open={true}
        title="Delete Workout"
        description="Are you sure?"
        confirmLabel="Delete Workout"
        cancelLabel="Keep Workout"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    const closeButton = screen.getByRole('button', { name: 'Close confirmation dialog' })
    const cancelButton = screen.getByRole('button', { name: 'Keep Workout' })
    const confirmButton = screen.getByRole('button', { name: 'Delete Workout' })

    expect(document.activeElement).toBe(cancelButton)

    // Tab from last focusable button wraps to first
    confirmButton.focus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(document.activeElement).toBe(closeButton)

    // Shift+Tab from first focusable button wraps to last
    closeButton.focus()
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(confirmButton)
  })

  it('keeps focus inside dialog on inline callback rerender and loading state', () => {
    const trigger = document.createElement('button')
    trigger.textContent = 'Trigger'
    document.body.appendChild(trigger)
    trigger.focus()

    const { rerender } = render(
      <ConfirmDialog
        open={true}
        title="Delete Workout"
        description="Are you sure?"
        confirmLabel="Delete Workout"
        cancelLabel="Cancel"
        loading={false}
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    )

    const dialog = screen.getByRole('alertdialog')
    const confirmButton = screen.getByRole('button', { name: 'Delete Workout' })
    confirmButton.focus()

    // Re-render with new inline onCancel reference — focus must stay on confirmButton
    rerender(
      <ConfirmDialog
        open={true}
        title="Delete Workout"
        description="Are you sure?"
        confirmLabel="Delete Workout"
        cancelLabel="Cancel"
        loading={false}
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    )
    expect(document.activeElement).toBe(confirmButton)

    // Transition to loading — focus must stay inside dialog (on dialog container), not trigger
    rerender(
      <ConfirmDialog
        open={true}
        title="Delete Workout"
        description="Are you sure?"
        confirmLabel="Delete Workout"
        cancelLabel="Cancel"
        loading={true}
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    )
    expect(dialog.getAttribute('aria-busy')).toBe('true')
    expect(dialog.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).not.toBe(trigger)

    // Escape should not close while loading
    const onCancelAfterLoad = vi.fn()
    rerender(
      <ConfirmDialog
        open={true}
        title="Delete Workout"
        description="Are you sure?"
        confirmLabel="Delete Workout"
        cancelLabel="Cancel"
        loading={true}
        onConfirm={() => {}}
        onCancel={onCancelAfterLoad}
      />,
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onCancelAfterLoad).not.toHaveBeenCalled()

    // Closing restores focus to trigger
    rerender(
      <ConfirmDialog
        open={false}
        title="Delete Workout"
        description="Are you sure?"
        onConfirm={() => {}}
        onCancel={onCancelAfterLoad}
      />,
    )
    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })

  it('does not throw if trigger element is unmounted before dialog closes', () => {
    const trigger = document.createElement('button')
    document.body.appendChild(trigger)
    trigger.focus()

    const { rerender } = render(
      <ConfirmDialog
        open={true}
        title="Delete Workout"
        description="Are you sure?"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    trigger.remove()

    expect(() =>
      rerender(
        <ConfirmDialog
          open={false}
          title="Delete Workout"
          description="Are you sure?"
          onConfirm={vi.fn()}
          onCancel={vi.fn()}
        />,
      ),
    ).not.toThrow()
  })

  it('renders optional error alert inside the dialog', () => {
    render(
      <ConfirmDialog
        open={true}
        title="Delete Workout"
        description="Are you sure?"
        error="Unable to delete workout session. Please try again."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toBe('Unable to delete workout session. Please try again.')
    expect(screen.getByRole('alertdialog').contains(alert)).toBe(true)
  })
})
