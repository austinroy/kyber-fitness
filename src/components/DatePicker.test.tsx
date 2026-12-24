import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DatePicker from './DatePicker'

describe('DatePicker', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('renders placeholder when no value is set and formatted date when value is provided', () => {
    const { rerender } = render(<DatePicker value="" onChange={vi.fn()} placeholder="Pick date" />)
    expect(screen.getByRole('button').textContent).toContain('Pick date')

    rerender(<DatePicker value="2026-05-15" onChange={vi.fn()} placeholder="Pick date" />)
    expect(screen.getByRole('button').textContent).toContain('May 15, 2026')
  })

  it('opens the calendar dropdown, selects a day, and emits YYYY-MM-DD on Apply', () => {
    const handleChange = vi.fn()
    render(<DatePicker value="2026-05-15" onChange={handleChange} />)

    fireEvent.click(screen.getByRole('button', { name: /May 15, 2026/i }))
    fireEvent.click(screen.getByRole('button', { name: '22' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

    expect(handleChange).toHaveBeenCalledTimes(1)
    expect(handleChange).toHaveBeenCalledWith('2026-05-22')
  })

  it('clamps the selected day when switching from a 31-day month to February', () => {
    const handleChange = vi.fn()
    render(<DatePicker value="2026-01-31" onChange={handleChange} />)

    fireEvent.click(screen.getByRole('button', { name: /Jan 31, 2026/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Month' }))
    fireEvent.click(screen.getByRole('button', { name: 'Feb' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

    expect(handleChange).toHaveBeenCalledWith('2026-02-28')
  })

  it('closes without calling onChange when Cancel or Escape is triggered', () => {
    const handleChange = vi.fn()
    render(<DatePicker value="2026-05-15" onChange={handleChange} />)

    fireEvent.click(screen.getByRole('button', { name: /May 15, 2026/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('button', { name: 'Apply' })).toBeNull()
    expect(handleChange).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /May 15, 2026/i }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('button', { name: 'Apply' })).toBeNull()
    expect(handleChange).not.toHaveBeenCalled()
  })

  it('does not open when disabled', () => {
    render(<DatePicker value="2026-05-15" onChange={vi.fn()} disabled />)

    const trigger = screen.getByRole('button', { name: /May 15, 2026/i })
    expect(trigger).toHaveProperty('disabled', true)
    fireEvent.click(trigger)
    expect(screen.queryByRole('button', { name: 'Apply' })).toBeNull()
  })
})
