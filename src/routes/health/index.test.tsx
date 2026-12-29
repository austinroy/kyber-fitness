import type { ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HealthMetricRecord } from '../../types/domain'

const {
  navigateMock,
  useUserMock,
  getCurrentUserProfileMock,
  getHealthMetricsHistoryMock,
  logHealthMetricMock,
  getTrainerClientsListMock,
  updateHealthMetricMock,
  deleteHealthMetricMock,
} = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  useUserMock: vi.fn(),
  getCurrentUserProfileMock: vi.fn(),
  getHealthMetricsHistoryMock: vi.fn(),
  logHealthMetricMock: vi.fn(),
  getTrainerClientsListMock: vi.fn(),
  updateHealthMetricMock: vi.fn(),
  deleteHealthMetricMock: vi.fn(),
}))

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

vi.mock('../../lib/actions', () => ({
  getCurrentUserProfile: (...args: unknown[]) => getCurrentUserProfileMock(...args),
  getHealthMetricsHistory: (...args: unknown[]) => getHealthMetricsHistoryMock(...args),
  logHealthMetric: (...args: unknown[]) => logHealthMetricMock(...args),
  getTrainerClientsList: (...args: unknown[]) => getTrainerClientsListMock(...args),
  updateHealthMetric: (...args: unknown[]) => updateHealthMetricMock(...args),
  deleteHealthMetric: (...args: unknown[]) => deleteHealthMetricMock(...args),
}))

import { Route } from './index'

const HealthDashboardPage = Route.options.component

const initialWeightMetrics: HealthMetricRecord[] = [
  {
    id: 'hm_1',
    userId: 'user_1',
    metricType: 'weight',
    value: 76.4,
    unit: 'kg',
    recordedAt: '2026-05-15T07:00:00.000Z',
    recordedByUserId: 'user_1',
    notes: 'Morning weigh-in',
  },
]

describe('Health metrics feature', () => {
  beforeEach(() => {
    navigateMock.mockReset()
    getCurrentUserProfileMock.mockReset()
    getHealthMetricsHistoryMock.mockReset()
    logHealthMetricMock.mockReset()
    getTrainerClientsListMock.mockReset()
    updateHealthMetricMock.mockReset()
    deleteHealthMetricMock.mockReset()

    useUserMock.mockReturnValue({ isLoaded: true, isSignedIn: true })
    getCurrentUserProfileMock.mockResolvedValue({
      authenticated: true,
      onboarded: true,
      user: {
        id: 'user_1',
        email: 'alex@example.com',
        name: 'Alex Runner',
        role: 'individual',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      profile: null,
      trainerProfile: null,
    })
    getHealthMetricsHistoryMock.mockResolvedValue(initialWeightMetrics)
    logHealthMetricMock.mockResolvedValue({ success: true })
    updateHealthMetricMock.mockResolvedValue({ success: true })
    deleteHealthMetricMock.mockResolvedValue({ success: true })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('logs a new weight entry and refreshes the metric history', async () => {
    const updatedMetrics: HealthMetricRecord[] = [
      {
        id: 'hm_2',
        userId: 'user_1',
        metricType: 'weight',
        value: 75.8,
        unit: 'kg',
        recordedAt: '2026-05-16T07:00:00.000Z',
        recordedByUserId: 'user_1',
        notes: 'Post-run check',
      },
      ...initialWeightMetrics,
    ]
    getHealthMetricsHistoryMock
      .mockResolvedValueOnce(initialWeightMetrics)
      .mockResolvedValueOnce(updatedMetrics)

    render(<HealthDashboardPage />)

    await screen.findByText('Morning weigh-in')

    fireEvent.change(screen.getByPlaceholderText('e.g. 75.0'), { target: { value: '75.8' } })
    fireEvent.change(screen.getByPlaceholderText('e.g. Morning weigh-in, fasted'), {
      target: { value: 'Post-run check' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }))

    await waitFor(() => {
      expect(logHealthMetricMock).toHaveBeenCalledWith({
        data: {
          metricType: 'weight',
          value: 75.8,
          unit: 'kg',
          notes: 'Post-run check',
          clientId: undefined,
        },
      })
    })
    await screen.findByText('Entry saved.')
    await screen.findByText('Post-run check')
  })

  it('switches metric tabs and fetches the selected metric type with matching unit', async () => {
    render(<HealthDashboardPage />)

    await screen.findByText('Morning weigh-in')

    fireEvent.click(screen.getByRole('tab', { name: /Resting HR/i }))

    await waitFor(() => {
      expect(getHealthMetricsHistoryMock).toHaveBeenCalledWith({
        data: {
          clientId: undefined,
          metricType: 'resting_hr',
        },
      })
    })

    fireEvent.change(screen.getByPlaceholderText('e.g. 60'), { target: { value: '54' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Entry' }))

    await waitFor(() => {
      expect(logHealthMetricMock).toHaveBeenCalledWith({
        data: {
          metricType: 'resting_hr',
          value: 54,
          unit: 'bpm',
          notes: undefined,
          clientId: undefined,
        },
      })
    })
  })

  it('edits an existing health metric inline and saves the updated values', async () => {
    render(<HealthDashboardPage />)

    await screen.findByText('Morning weigh-in')

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

    const valueInput = screen.getByDisplayValue('76.4')
    const notesInput = screen.getByDisplayValue('Morning weigh-in')
    fireEvent.change(valueInput, { target: { value: '76.1' } })
    fireEvent.change(notesInput, { target: { value: 'Adjusted reading' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateHealthMetricMock).toHaveBeenCalledWith({
        data: {
          metricId: 'hm_1',
          metricType: 'weight',
          value: 76.1,
          unit: 'kg',
          notes: 'Adjusted reading',
          clientId: undefined,
        },
      })
    })
    await screen.findByText('Entry updated.')
  })

  it('deletes an existing health metric after user confirmation', async () => {
    render(<HealthDashboardPage />)

    await screen.findByText('Morning weigh-in')
    fireEvent.click(screen.getByRole('button', { name: /Delete body weight entry/i }))

    expect(screen.getByRole('alertdialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Entry' }))

    await waitFor(() => {
      expect(deleteHealthMetricMock).toHaveBeenCalledWith({
        data: {
          metricId: 'hm_1',
          clientId: undefined,
        },
      })
    })
    await screen.findByText('Entry deleted.')
  })
})
