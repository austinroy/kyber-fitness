import type { ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { navigateMock, useUserMock, getCurrentUserProfileMock, onboardUserMock } = vi.hoisted(
  () => ({
    navigateMock: vi.fn(),
    useUserMock: vi.fn(),
    getCurrentUserProfileMock: vi.fn(),
    onboardUserMock: vi.fn(),
  }),
)

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: { component: React.ComponentType }) => ({ options }),
  useNavigate: () => navigateMock,
  Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('@clerk/tanstack-start', () => ({
  useUser: () => useUserMock(),
}))

vi.mock('../lib/actions', () => ({
  getCurrentUserProfile: (...args: unknown[]) => getCurrentUserProfileMock(...args),
  onboardUser: (...args: unknown[]) => onboardUserMock(...args),
}))

import { Route } from './onboarding'

const OnboardingPage = Route.options.component

describe('Onboarding feature', () => {
  beforeEach(() => {
    navigateMock.mockReset()
    getCurrentUserProfileMock.mockReset()
    onboardUserMock.mockReset()
    useUserMock.mockReturnValue({
      isLoaded: true,
      isSignedIn: true,
      user: {
        fullName: 'Alex Runner',
        username: 'alexr',
        primaryEmailAddress: { emailAddress: 'alex@example.com' },
      },
    })
    getCurrentUserProfileMock.mockResolvedValue({ authenticated: true, onboarded: false })
    onboardUserMock.mockResolvedValue({ success: true })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('completes athlete onboarding and navigates to the dashboard', async () => {
    render(<OnboardingPage />)

    await screen.findByText('COMPLETE YOUR PROFILE')

    fireEvent.change(screen.getByPlaceholderText('e.g. 178'), { target: { value: '180.5' } })
    fireEvent.change(screen.getByPlaceholderText('e.g. Build strength, run a 5k'), {
      target: { value: 'Run a sub-20 5k' },
    })
    fireEvent.change(
      screen.getByPlaceholderText('Any past injuries, limitations, or notes for your coach...'),
      { target: { value: 'Recovering from ankle sprain' } },
    )

    fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }))

    await waitFor(() => {
      expect(onboardUserMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          role: 'individual',
          name: 'Alex Runner',
          email: 'alex@example.com',
          height: 180.5,
          activityLevel: 'moderate',
          fitnessGoal: 'Run a sub-20 5k',
          notes: 'Recovering from ankle sprain',
        }),
      })
    })
    expect(navigateMock).toHaveBeenCalledWith({ to: '/dashboard' })
  })

  it('switches to trainer onboarding and submits coaching profile details', async () => {
    render(<OnboardingPage />)

    await screen.findByText('COMPLETE YOUR PROFILE')

    fireEvent.click(screen.getByRole('button', { name: /Trainer \/ Coach/i }))

    fireEvent.change(screen.getByPlaceholderText('e.g. Peak Performance Gym'), {
      target: { value: 'Apex Athletics' },
    })
    fireEvent.change(screen.getByPlaceholderText('e.g. 5'), { target: { value: '8' } })
    fireEvent.change(screen.getByPlaceholderText('e.g. Strength training, endurance, mobility'), {
      target: { value: 'Strength & conditioning' },
    })
    fireEvent.change(
      screen.getByPlaceholderText('Describe your coaching philosophy and background...'),
      { target: { value: 'Evidence-based strength coaching' } },
    )

    fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }))

    await waitFor(() => {
      expect(onboardUserMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          role: 'trainer',
          name: 'Alex Runner',
          email: 'alex@example.com',
          businessName: 'Apex Athletics',
          yearsExperience: 8,
          specialization: 'Strength & conditioning',
          bio: 'Evidence-based strength coaching',
        }),
      })
    })
    expect(navigateMock).toHaveBeenCalledWith({ to: '/dashboard' })
  })

  it('redirects already-onboarded users directly to the dashboard', async () => {
    getCurrentUserProfileMock.mockResolvedValue({ authenticated: true, onboarded: true })

    render(<OnboardingPage />)

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith({ to: '/dashboard' })
    })
  })

  it('surfaces an error message when onboarding submission fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    onboardUserMock.mockRejectedValue(new Error('Database unavailable'))

    render(<OnboardingPage />)

    await screen.findByText('COMPLETE YOUR PROFILE')
    fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }))

    await screen.findByText('Database unavailable')
    expect(navigateMock).not.toHaveBeenCalled()
  })
})
