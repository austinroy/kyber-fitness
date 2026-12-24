import type { ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NotificationRecord } from '../types/domain'

const {
  navigateMock,
  useUserMock,
  getCurrentUserProfileMock,
  getNotificationsMock,
  markNotificationReadMock,
  markAllNotificationsReadMock,
} = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  useUserMock: vi.fn(),
  getCurrentUserProfileMock: vi.fn(),
  getNotificationsMock: vi.fn(),
  markNotificationReadMock: vi.fn(),
  markAllNotificationsReadMock: vi.fn(),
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

vi.mock('../lib/actions', () => ({
  getCurrentUserProfile: (...args: unknown[]) => getCurrentUserProfileMock(...args),
  getNotifications: (...args: unknown[]) => getNotificationsMock(...args),
  markNotificationRead: (...args: unknown[]) => markNotificationReadMock(...args),
  markAllNotificationsRead: (...args: unknown[]) => markAllNotificationsReadMock(...args),
}))

import { Route } from './notifications'

const NotificationsPage = Route.options.component

const sampleNotifications: NotificationRecord[] = [
  {
    id: 'ntf_1',
    userId: 'user_1',
    actorUserId: 'coach_1',
    actorName: 'Coach Sam',
    type: 'client_invite',
    title: 'New trainer invite',
    body: 'Coach Sam invited you to connect on Kyber Fitness.',
    href: '/my-trainers',
    readAt: null,
    createdAt: '2026-05-15T10:00:00.000Z',
  },
  {
    id: 'ntf_2',
    userId: 'user_1',
    actorUserId: 'coach_1',
    actorName: 'Coach Sam',
    type: 'program_assignment',
    title: 'Program assigned',
    body: 'Upper Body Strength was assigned to you.',
    href: '/workouts/new',
    readAt: null,
    createdAt: '2026-05-14T08:30:00.000Z',
  },
]

describe('Notifications feature', () => {
  beforeEach(() => {
    navigateMock.mockReset()
    getCurrentUserProfileMock.mockReset()
    getNotificationsMock.mockReset()
    markNotificationReadMock.mockReset()
    markAllNotificationsReadMock.mockReset()

    useUserMock.mockReturnValue({ isLoaded: true, isSignedIn: true })
    getCurrentUserProfileMock.mockResolvedValue({ authenticated: true, onboarded: true })
    getNotificationsMock.mockResolvedValue(sampleNotifications)
    markNotificationReadMock.mockResolvedValue({ success: true })
    markAllNotificationsReadMock.mockResolvedValue({ success: true })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('loads notifications and marks an individual notification as read', async () => {
    render(<NotificationsPage />)

    await screen.findByText('New trainer invite')
    expect(screen.getByText('Program assigned')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Mark Read' })).toHaveLength(2)

    fireEvent.click(screen.getAllByRole('button', { name: 'Mark Read' })[0])

    await waitFor(() => {
      expect(markNotificationReadMock).toHaveBeenCalledWith({
        data: { notificationId: 'ntf_1' },
      })
    })
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Mark Read' })).toHaveLength(1)
    })
  })

  it('filters notifications by unread status', async () => {
    render(<NotificationsPage />)

    await screen.findByText('New trainer invite')
    expect(getNotificationsMock).toHaveBeenCalledWith({ data: { unreadOnly: false } })

    fireEvent.click(screen.getByRole('button', { name: 'unread' }))

    await waitFor(() => {
      expect(getNotificationsMock).toHaveBeenCalledWith({ data: { unreadOnly: true } })
    })
  })

  it('marks all notifications as read', async () => {
    render(<NotificationsPage />)

    await screen.findByText('New trainer invite')
    fireEvent.click(screen.getByRole('button', { name: 'Mark All Read' }))

    await waitFor(() => {
      expect(markAllNotificationsReadMock).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Mark Read' })).toBeNull()
    })
  })

  it('redirects un-onboarded users to onboarding', async () => {
    getCurrentUserProfileMock.mockResolvedValue({ authenticated: true, onboarded: false })

    render(<NotificationsPage />)

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith({ to: '/onboarding' })
    })
  })
})
