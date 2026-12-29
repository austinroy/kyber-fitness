import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useUser } from '@clerk/tanstack-start'
import { useEffect, useState } from 'react'
import ConfirmDialog from '../../components/ConfirmDialog'
import WorkoutExercisesManager from '../../components/WorkoutExercisesManager'
import type { PersistWorkoutExercisePayload } from '../../components/WorkoutExercisesManager.types'
import {
  deleteWorkoutSession,
  getWorkoutSessionsHistory,
  getCurrentUserProfile,
  updateWorkoutSession,
} from '../../lib/actions'
import type { WorkoutSessionRecord } from '../../types/domain'

export const Route = createFileRoute('/workouts/')({
  ssr: false,
  component: WorkoutsPage,
})

function WorkoutsPage() {
  const { isLoaded, isSignedIn } = useUser()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<WorkoutSessionRecord[]>([])
  const [selectedSession, setSelectedSession] = useState<WorkoutSessionRecord | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [savingExercises, setSavingExercises] = useState(false)
  const [pendingDeleteSession, setPendingDeleteSession] = useState<WorkoutSessionRecord | null>(
    null,
  )
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const handleSaveSelectedSessionExercises = async (
    nextExercises: PersistWorkoutExercisePayload[],
  ) => {
    if (!selectedSession) return

    setSavingExercises(true)
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await updateWorkoutSession({
        data: {
          sessionId: selectedSession.id,
          title: selectedSession.title,
          sessionDate: selectedSession.sessionDate,
          durationMinutes: selectedSession.durationMinutes ?? undefined,
          location: selectedSession.location || undefined,
          notes: selectedSession.notes || undefined,
          exercises: nextExercises,
        },
      })
      const refreshed = await getWorkoutSessionsHistory()
      const nextSessions = refreshed || []
      setSessions(nextSessions)
      const updatedSelected =
        nextSessions.find((item) => item.id === selectedSession.id) || nextSessions[0] || null
      setSelectedSession(updatedSelected)
      setSuccessMsg('Exercises and sets updated.')
      setTimeout(() => setSuccessMsg(''), 3000)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update exercises and sets.')
    } finally {
      setSavingExercises(false)
    }
  }

  const handleRequestDeleteSession = (session: WorkoutSessionRecord, event?: React.MouseEvent) => {
    if (event) {
      event.stopPropagation()
    }
    setPendingDeleteSession(session)
  }

  const handleConfirmDeleteSession = async () => {
    if (!pendingDeleteSession) return
    const sessionId = pendingDeleteSession.id

    setDeletingId(sessionId)
    setErrorMsg('')
    try {
      await deleteWorkoutSession({ data: { sessionId } })
      setSessions((prev) => {
        const next = prev.filter((item) => item.id !== sessionId)
        setSelectedSession((current) =>
          current?.id === sessionId ? (next.length > 0 ? next[0] : null) : current,
        )
        return next
      })
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete workout session.')
    } finally {
      setPendingDeleteSession(null)
      setDeletingId(null)
    }
  }

  useEffect(() => {
    if (isLoaded) {
      if (!isSignedIn) {
        navigate({ to: '/sign-in' })
      } else {
        getCurrentUserProfile()
          .then((res) => {
            if (res && res.authenticated) {
              if (!res.onboarded) {
                navigate({ to: '/onboarding' })
              } else {
                getWorkoutSessionsHistory()
                  .then((hist) => {
                    setSessions(hist || [])
                    if (hist && hist.length > 0) {
                      setSelectedSession(hist[0])
                    }
                    setLoading(false)
                  })
                  .catch(() => setLoading(false))
              }
            } else {
              navigate({ to: '/onboarding' })
            }
          })
          .catch(() => setLoading(false))
      }
    }
  }, [isLoaded, isSignedIn])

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
        <p className="body-md text-[var(--on-surface-variant)] mt-4">Loading your workouts...</p>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 py-2">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-white/5 pb-4">
        <div className="min-w-0">
          <div className="chip mb-1">WORKOUTS</div>
          <h1 className="headline-lg font-black text-slate-900 dark:text-white m-0 text-2xl sm:text-3xl break-words">
            Workout History
          </h1>
        </div>
        <Link to="/workouts/new" className="btn btn-primary text-xs w-full sm:w-auto">
          <span className="material-symbols-outlined mr-1.5 text-base">add</span>
          Log a Workout
        </Link>
      </div>

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 text-xs rounded bg-green-950/40 border border-green-900 text-green-300"
        >
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3 text-xs rounded bg-red-950/40 border border-red-900 text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="card text-center py-16">
          <span className="material-symbols-outlined text-slate-300 dark:text-white/10 text-6xl mb-4">
            fitness_center
          </span>
          <h3 className="headline-md font-bold text-slate-900 dark:text-white text-xl">
            No workouts logged yet
          </h3>
          <p className="body-md text-[var(--on-surface-variant)] max-w-md mx-auto mt-2 mb-6">
            Track your strength and cardio sessions to start building your workout history.
          </p>
          <Link to="/workouts/new" className="btn btn-primary text-xs px-4 py-2">
            Log your first workout
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* List panel */}
          <div className="lg:col-span-1 space-y-4">
            <h3 className="label-md text-[var(--on-surface-variant)] text-xs mb-2">
              Workouts ({sessions.length})
            </h3>
            <div className="space-y-3 overflow-y-auto max-h-none lg:max-h-[70vh] lg:pr-2">
              {sessions.map((sess) => (
                <div
                  key={sess.id}
                  className={`card text-left w-full relative transition-all block ${
                    selectedSession?.id === sess.id
                      ? 'border-[var(--primary-container)] bg-lime-500/5 dark:bg-white/[0.03]'
                      : 'border-slate-200 dark:border-white/5 bg-[var(--surface-container)] hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={selectedSession?.id === sess.id}
                    onClick={() => setSelectedSession(sess)}
                    className="w-full text-left block cursor-pointer bg-transparent border-0 p-0"
                  >
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1 sm:gap-3">
                      <h4 className="font-bold text-slate-900 dark:text-white text-base break-words m-0 min-w-0">
                        {sess.title}
                      </h4>
                      <span className="text-[10px] text-[var(--on-surface-variant)] whitespace-nowrap">
                        {sess.sessionDate}
                      </span>
                    </div>
                    <p className="body-md text-xs text-[var(--on-surface-variant)] mt-1 mb-3">
                      {sess.exercises.length} exercise{sess.exercises.length === 1 ? '' : 's'}
                    </p>

                    <div className="flex flex-wrap gap-1">
                      {sess.exercises.map((ex) => (
                        <span
                          key={ex.id}
                          className="chip py-0.5 px-2 text-[8px] max-w-full break-words"
                        >
                          {ex.name}
                        </span>
                      ))}
                    </div>
                  </button>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Link
                      to="/workouts/$sessionId"
                      params={{ sessionId: sess.id }}
                      className="btn btn-secondary flex-1 justify-center text-[10px] py-1.5 px-2"
                    >
                      View
                    </Link>
                    <Link
                      to="/workouts/new"
                      search={{ sessionId: sess.id }}
                      className="btn btn-secondary flex-1 justify-center text-[10px] py-1.5 px-2"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      disabled={deletingId === sess.id}
                      onClick={(event) => handleRequestDeleteSession(sess, event)}
                      aria-label={`Delete ${sess.title}`}
                      className="btn btn-danger justify-center text-[10px] py-1.5 px-2.5"
                    >
                      {deletingId === sess.id ? '...' : 'Delete'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Details panel */}
          <div className="lg:col-span-2">
            {selectedSession ? (
              <div className="card space-y-6">
                {/* Detail Header */}
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 border-b border-slate-200 dark:border-white/5 pb-4">
                  <div className="min-w-0">
                    <h2 className="headline-lg text-xl sm:text-2xl font-black text-slate-900 dark:text-white m-0 break-words">
                      {selectedSession.title}
                    </h2>
                    <p className="body-md text-xs text-[var(--on-surface-variant)] mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="material-symbols-outlined text-sm">calendar_month</span>
                      {selectedSession.sessionDate}
                      {selectedSession.durationMinutes && (
                        <>
                          <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-white/20"></span>
                          <span className="material-symbols-outlined text-sm">schedule</span>
                          {selectedSession.durationMinutes} min
                        </>
                      )}
                      {selectedSession.location && (
                        <>
                          <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-white/20"></span>
                          <span className="material-symbols-outlined text-sm">location_on</span>
                          {selectedSession.location}
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-col sm:items-end gap-2">
                    <div className="text-left sm:text-right">
                      <p className="label-md text-[var(--on-surface-variant)] text-[10px] m-0">
                        Recorded By
                      </p>
                      <p className="body-md text-xs font-bold text-slate-900 dark:text-white mt-0.5 capitalize">
                        {selectedSession.recordedByName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to="/workouts/new"
                        search={{ sessionId: selectedSession.id }}
                        className="btn btn-secondary text-xs py-1 px-3"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-xs mr-1">
                          edit
                        </span>
                        Edit Workout
                      </Link>
                      <button
                        type="button"
                        disabled={deletingId === selectedSession.id}
                        onClick={() => handleRequestDeleteSession(selectedSession)}
                        aria-label={`Delete ${selectedSession.title}`}
                        className="btn btn-danger text-xs py-1 px-3"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-xs mr-1">
                          delete
                        </span>
                        {deletingId === selectedSession.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Session Notes */}
                {selectedSession.notes && (
                  <div className="p-3 rounded-md bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/5">
                    <p className="label-md text-[var(--on-surface-variant)] text-[10px] m-0">
                      Session Notes
                    </p>
                    <p className="body-md text-sm text-slate-900 dark:text-white mt-1 m-0 italic">
                      "{selectedSession.notes}"
                    </p>
                  </div>
                )}

                {/* Exercises & Sets details list */}
                <div className="space-y-4">
                  <h3 className="label-md text-lime-700 dark:text-[#D4FF00] text-xs flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-sm">
                      toc
                    </span>
                    Volume & Set Details
                  </h3>

                  <WorkoutExercisesManager
                    session={selectedSession}
                    saving={savingExercises}
                    headingLevel="h4"
                    onSaveExercises={handleSaveSelectedSessionExercises}
                  />
                </div>
              </div>
            ) : (
              <div className="card text-center py-20 bg-slate-50/50 dark:bg-white/[0.01] border-slate-200 dark:border-white/5 border-dashed">
                <span className="material-symbols-outlined text-slate-300 dark:text-white/5 text-5xl">
                  description
                </span>
                <p className="body-md text-[var(--on-surface-variant)] mt-2">
                  Select a session from the archives to review performance biometrics.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteSession)}
        title="Delete Workout Session"
        description={
          pendingDeleteSession
            ? `Are you sure you want to delete "${pendingDeleteSession.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Workout"
        loading={Boolean(deletingId)}
        onConfirm={handleConfirmDeleteSession}
        onCancel={() => setPendingDeleteSession(null)}
      />
    </div>
  )
}
