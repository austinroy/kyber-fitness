import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseRecord } from '../../types/domain'

const {
  navigateMock,
  useUserMock,
  searchMock,
  getCurrentUserProfileMock,
  getExercisesListMock,
  getTrainerClientsListMock,
  saveWorkoutSessionMock,
  updateWorkoutSessionMock,
  getWorkoutSessionDetailsMock,
  getAssignedWorkoutProgramDetailsMock,
} = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  useUserMock: vi.fn(),
  searchMock: vi.fn(),
  getCurrentUserProfileMock: vi.fn(),
  getExercisesListMock: vi.fn(),
  getTrainerClientsListMock: vi.fn(),
  saveWorkoutSessionMock: vi.fn(),
  updateWorkoutSessionMock: vi.fn(),
  getWorkoutSessionDetailsMock: vi.fn(),
  getAssignedWorkoutProgramDetailsMock: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: { component: React.ComponentType }) => ({
    options,
    useSearch: () => searchMock(),
  }),
  useNavigate: () => navigateMock,
}))

vi.mock('@clerk/tanstack-start', () => ({
  useUser: () => useUserMock(),
}))

vi.mock('../../components/DatePicker', () => ({
  default: ({
    id,
    value,
    onChange,
  }: {
    id?: string
    value: string
    onChange: (value: string) => void
  }) => <input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} />,
}))

vi.mock('../../lib/actions', () => ({
  getCurrentUserProfile: (...args: unknown[]) => getCurrentUserProfileMock(...args),
  getExercisesList: (...args: unknown[]) => getExercisesListMock(...args),
  createCustomExercise: vi.fn(),
  updateCustomExercise: vi.fn(),
  deleteCustomExercise: vi.fn(),
  getTrainerClientsList: (...args: unknown[]) => getTrainerClientsListMock(...args),
  saveWorkoutSession: (...args: unknown[]) => saveWorkoutSessionMock(...args),
  updateWorkoutSession: (...args: unknown[]) => updateWorkoutSessionMock(...args),
  getWorkoutSessionDetails: (...args: unknown[]) => getWorkoutSessionDetailsMock(...args),
  getAssignedWorkoutProgramDetails: (...args: unknown[]) =>
    getAssignedWorkoutProgramDetailsMock(...args),
}))

import { Route } from './new'

const LogWorkoutPage = Route.options.component

const sampleExercises: ExerciseRecord[] = [
  {
    id: 'ex_squat',
    name: 'Barbell Back Squat',
    category: 'strength',
    defaultUnit: 'kg',
    isGlobal: 1,
  },
]

describe('LogWorkoutPage pinned bottom action bar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useUserMock.mockReturnValue({ isLoaded: true, isSignedIn: true })
    searchMock.mockReturnValue({})
    getCurrentUserProfileMock.mockResolvedValue({
      authenticated: true,
      user: { id: 'user_1', role: 'individual', name: 'Alex' },
    })
    getExercisesListMock.mockResolvedValue(sampleExercises)
    getTrainerClientsListMock.mockResolvedValue([])
    saveWorkoutSessionMock.mockResolvedValue({ success: true, sessionId: 'ws_new' })
  })

  afterEach(() => {
    cleanup()
  })

  it('renders Save Workout and Cancel inside a single sticky bottom action bar', async () => {
    render(<LogWorkoutPage />)

    await screen.findByRole('heading', { name: 'LOG WORKOUT' })
    const actionBar = screen.getByRole('region', { name: 'Workout actions' })
    expect(actionBar.className).toContain('sticky')

    const saveButtons = screen.getAllByRole('button', { name: /Save Workout/i })
    expect(saveButtons).toHaveLength(1)
    expect(actionBar.contains(saveButtons[0])).toBe(true)

    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel' })
    expect(cancelButtons).toHaveLength(1)
    expect(actionBar.contains(cancelButtons[0])).toBe(true)
  })

  it('displays validation errors inside the pinned bottom action bar', async () => {
    render(<LogWorkoutPage />)

    await screen.findByRole('heading', { name: 'LOG WORKOUT' })
    const actionBar = screen.getByRole('region', { name: 'Workout actions' })
    fireEvent.click(within(actionBar).getByRole('button', { name: /Save Workout/i }))

    const alert = await within(actionBar).findByRole('alert')
    expect(alert.textContent).toBe('Please add at least one exercise to your workout.')
    expect(saveWorkoutSessionMock).not.toHaveBeenCalled()
  })

  it('updates live summary and saves a new workout from the pinned bottom action bar', async () => {
    render(<LogWorkoutPage />)

    await screen.findByText('Barbell Back Squat')
    fireEvent.change(screen.getByLabelText('Workout Title'), {
      target: { value: 'Push & Legs' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Barbell Back Squat/i }))

    const actionBar = screen.getByRole('region', { name: 'Workout actions' })
    expect(within(actionBar).getByText('Push & Legs')).toBeTruthy()
    expect(within(actionBar).getByText('1 exercise · 1 set')).toBeTruthy()

    fireEvent.click(within(actionBar).getByRole('button', { name: /Save Workout/i }))

    await waitFor(() => {
      expect(saveWorkoutSessionMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: 'Push & Legs',
          exercises: [
            expect.objectContaining({
              exerciseId: 'ex_squat',
              orderIndex: 0,
            }),
          ],
        }),
      })
    })
    expect(navigateMock).toHaveBeenCalledWith({ to: '/workouts/' })
  })
})
