import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPostAuthRedirectUrl, useCleanPostAuthRedirect } from './auth-redirects'

describe('createPostAuthRedirectUrl', () => {
  it('preserves allowed post-auth targets', () => {
    expect(createPostAuthRedirectUrl('/sign-in', '/dashboard')).toBe(
      '/sign-in?kyber_post_auth_target=%2Fdashboard',
    )
    expect(createPostAuthRedirectUrl('/sign-up', '/onboarding')).toBe(
      '/sign-up?kyber_post_auth_target=%2Fonboarding',
    )
  })

  it('falls back to /dashboard for disallowed targets', () => {
    expect(createPostAuthRedirectUrl('/sign-in', 'https://evil.example.com')).toBe(
      '/sign-in?kyber_post_auth_target=%2Fdashboard',
    )
    expect(createPostAuthRedirectUrl('/sign-in', '/admin')).toBe(
      '/sign-in?kyber_post_auth_target=%2Fdashboard',
    )
    expect(createPostAuthRedirectUrl('/sign-in', '')).toBe(
      '/sign-in?kyber_post_auth_target=%2Fdashboard',
    )
  })
})

describe('useCleanPostAuthRedirect', () => {
  const replaceMock = vi.fn()
  const originalLocation = window.location

  beforeEach(() => {
    replaceMock.mockReset()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...originalLocation,
        pathname: '/sign-in',
        search: '',
        replace: replaceMock,
      },
    })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    })
  })

  it('does nothing when the user is not signed in', () => {
    window.location.search = '?kyber_post_auth_target=%2Fonboarding'
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})

    renderHook(() => useCleanPostAuthRedirect(false))

    expect(replaceStateSpy).not.toHaveBeenCalled()
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('does nothing when no post-auth target query parameter is present', () => {
    window.location.search = '?other=1'
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})

    renderHook(() => useCleanPostAuthRedirect(true))

    expect(replaceStateSpy).not.toHaveBeenCalled()
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('cleans the URL and redirects to an allowed target when signed in', () => {
    window.location.search = '?kyber_post_auth_target=%2Fonboarding'
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})

    renderHook(() => useCleanPostAuthRedirect(true))

    expect(replaceStateSpy).toHaveBeenCalledWith(null, '', '/sign-in')
    expect(replaceMock).toHaveBeenCalledWith('/onboarding')
  })

  it('falls back to /dashboard for an untrusted target query parameter', () => {
    window.location.search = '?kyber_post_auth_target=https%3A%2F%2Fevil.example.com'
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})

    renderHook(() => useCleanPostAuthRedirect(true))

    expect(replaceStateSpy).toHaveBeenCalledWith(null, '', '/sign-in')
    expect(replaceMock).toHaveBeenCalledWith('/dashboard')
  })
})
