import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useUser } from '@clerk/tanstack-start'
import { useEffect, useState } from 'react'
import {
  getCurrentUserProfile,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../lib/actions'
import type { NotificationRecord } from '../types/domain'

export const Route = createFileRoute('/notifications')({
  ssr: false,
  component: NotificationsPage,
})

function NotificationsPage() {
  const { isLoaded, isSignedIn } = useUser()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isLoaded) return
    if (!isSignedIn) {
      navigate({ to: '/sign-in' })
      return
    }

    getCurrentUserProfile()
      .then((res) => {
        if (!res?.onboarded) {
          navigate({ to: '/onboarding' })
          return
        }
        return loadNotifications(filter)
      })
      .catch(() => {
        setError('Unable to load notification inbox.')
        setLoading(false)
      })
  }, [isLoaded, isSignedIn, filter])

  const loadNotifications = async (mode: 'all' | 'unread') => {
    setLoading(true)
    setError('')
    try {
      const rows = await getNotifications({ data: { unreadOnly: mode === 'unread' } })
      setNotifications(rows || [])
    } catch (err) {
      console.error(err)
      setError('Unable to load notification inbox.')
    } finally {
      setLoading(false)
    }
  }

  const handleMarkRead = async (notificationId: string) => {
    await markNotificationRead({ data: { notificationId } })
    setNotifications((current) =>
      current.map((item) =>
        item.id === notificationId ? { ...item, readAt: new Date().toISOString() } : item,
      ),
    )
  }

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead()
    const now = new Date().toISOString()
    setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || now })))
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col items-center justify-center min-h-[50vh]"
      >
        <div
          aria-hidden="true"
          className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--primary-container)]"
        ></div>
        <p className="body-md text-[var(--on-surface-variant)] mt-4">Loading notifications...</p>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 py-2">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/5 pb-6">
        <div>
          <div className="chip chip-cyan mb-2">ACTIVITY</div>
          <h1 className="display-lg text-3xl font-black m-0 text-slate-900 dark:text-white uppercase">
            Notifications
          </h1>
          <p className="body-md text-[var(--on-surface-variant)] m-0">
            Trainer invites, assigned workouts, and updates appear here.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter notifications"
            className="flex rounded-md border border-slate-200 dark:border-white/10 overflow-hidden"
          >
            {(['all', 'unread'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={filter === mode}
                onClick={() => setFilter(mode)}
                className={`px-4 py-2 text-xs font-bold uppercase ${
                  filter === mode
                    ? 'bg-[var(--secondary-container)] text-white dark:text-black'
                    : 'bg-slate-100 dark:bg-white/5 text-[var(--on-surface-variant)] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="btn btn-secondary text-xs py-1.5 px-3"
          >
            Mark All Read
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-md bg-red-950/40 border border-red-900 text-red-300 body-md"
        >
          {error}
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="card text-center py-16 border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.01] max-w-2xl mx-auto">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[var(--secondary-container)] text-5xl mb-4"
          >
            notifications
          </span>
          <h2 className="headline-lg font-black text-slate-900 dark:text-white text-xl">
            All caught up
          </h2>
          <p className="body-md text-[var(--on-surface-variant)] text-sm max-w-md mx-auto mt-2">
            New invites, assigned workouts, and notifications will show up here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`card p-5 border ${
                item.readAt
                  ? 'border-slate-200 dark:border-white/5 bg-white dark:bg-white/[0.02]'
                  : 'border-[var(--secondary-container)] bg-cyan-500/5 dark:bg-[rgba(0,238,252,0.03)]'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.readAt && <span className="chip chip-cyan text-[9px]">UNREAD</span>}
                    <span className="text-[10px] text-[var(--on-surface-variant)] uppercase tracking-wider">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h2 className="headline-md text-slate-900 dark:text-white font-black text-lg m-0">
                    {item.title}
                  </h2>
                  <p className="body-md text-[var(--on-surface-variant)] text-sm m-0">
                    {item.body}
                  </p>
                </div>
                <div className="flex gap-2">
                  {item.href && (
                    <Link to={item.href} className="btn btn-primary text-xs py-1.5 px-3">
                      Open
                    </Link>
                  )}
                  {!item.readAt && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(item.id)}
                      className="btn btn-secondary text-xs py-1.5 px-3"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
