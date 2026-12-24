import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ThemeToggle from './ThemeToggle'

function mockMatchMedia(prefersDark: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: prefersDark,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

describe('ThemeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.className = ''
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.colorScheme = ''
    mockMatchMedia(true)
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('defaults to auto mode and applies system dark theme', () => {
    render(<ThemeToggle />)

    const button = screen.getByRole('button')
    expect(button.getAttribute('aria-label')).toContain('Theme mode: auto (system)')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.getAttribute('data-theme')).toBeNull()
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('initializes from a valid stored theme preference', () => {
    window.localStorage.setItem('theme', 'light')

    render(<ThemeToggle />)

    const button = screen.getByRole('button')
    expect(button.getAttribute('aria-label')).toContain('Theme mode: light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(document.documentElement.style.colorScheme).toBe('light')
  })

  it('cycles through auto -> light -> dark -> auto when clicked', () => {
    render(<ThemeToggle />)
    const button = screen.getByRole('button')

    fireEvent.click(button)
    expect(window.localStorage.getItem('theme')).toBe('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')

    fireEvent.click(button)
    expect(window.localStorage.getItem('theme')).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    fireEvent.click(button)
    expect(window.localStorage.getItem('theme')).toBe('auto')
    expect(document.documentElement.getAttribute('data-theme')).toBeNull()
  })
})
