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
})
