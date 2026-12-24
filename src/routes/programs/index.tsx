import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useUser } from '@clerk/tanstack-start'
import { useEffect, useState } from 'react'
import ConfirmDialog from '../../components/ConfirmDialog'
import {
  getCurrentUserProfile,
  getWorkoutPrograms,
  deleteWorkoutProgram,
  getTrainerClientsList,
  assignProgramToClient,
} from '../../lib/actions'
import type { TrainerClientRecord, WorkoutProgramSummary } from '../../types/domain'

export const Route = createFileRoute('/programs/')({
  ssr: false,
  component: ProgramsDashboardPage,
})

function ProgramsDashboardPage() {
  const { isLoaded, isSignedIn } = useUser()
  const navigate = useNavigate()

  // App & loading states
  const [loading, setLoading] = useState(true)
  const [programs, setPrograms] = useState<WorkoutProgramSummary[]>([])
  const [clients, setClients] = useState<TrainerClientRecord[]>([])

  // Modal / Assign States
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [selectedProgram, setSelectedProgram] = useState<WorkoutProgramSummary | null>(null)
  const [selectedClientId, setSelectedClientId] = useState('')
  const [coachNotes, setCoachNotes] = useState('')
  const [scheduledFor, setScheduledFor] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [recurrence, setRecurrence] = useState<'none' | 'weekly' | 'biweekly' | 'monthly'>('none')

  const [assigning, setAssigning] = useState(false)
  const [assignSuccess, setAssignSuccess] = useState('')
  const [assignError, setAssignError] = useState('')
  const [error, setError] = useState('')
  const [pendingDeleteProgram, setPendingDeleteProgram] = useState<WorkoutProgramSummary | null>(
    null,
  )
  const [deletingProgram, setDeletingProgram] = useState(false)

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
              } else if (res.user.role !== 'trainer') {
                navigate({ to: '/dashboard' })
              } else {
                loadProgramsData()
              }
            } else {
              navigate({ to: '/onboarding' })
            }
          })
          .catch(() => setLoading(false))
      }
    }
  }, [isLoaded, isSignedIn])

  const loadProgramsData = async () => {
    try {
      setLoading(true)
      const progs = await getWorkoutPrograms()
      setPrograms(progs || [])

      const clientRels = await getTrainerClientsList()
      const activeClients = clientRels?.filter((rel) => rel.status === 'active') || []
      setClients(activeClients)
    } catch (err) {
      console.error(err)
      setError('Failed to load programs.')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!pendingDeleteProgram) return

    setDeletingProgram(true)
    setError('')
    try {
      await deleteWorkoutProgram({ data: { programId: pendingDeleteProgram.id } })
      setPrograms((prev) => prev.filter((p) => p.id !== pendingDeleteProgram.id))
      setPendingDeleteProgram(null)
    } catch (err) {
      console.error(err)
      setError('Could not delete program. Please try again.')
    } finally {
      setDeletingProgram(false)
    }
  }

  const handleOpenAssignModal = (program: WorkoutProgramSummary) => {
    setSelectedProgram(program)
    if (clients.length > 0) {
      setSelectedClientId(clients[0].client.id)
    } else {
      setSelectedClientId('')
    }
    setCoachNotes('')
    setScheduledFor('')
    setDueAt('')
    setRecurrence('none')
    setAssignSuccess('')
    setAssignError('')
    setShowAssignModal(true)
  }

  const handleAssignProgram = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProgram || !selectedClientId) {
      setAssignError('Please select a client.')
      return
    }

    setAssigning(true)
    setAssignError('')
    setAssignSuccess('')

    try {
      await assignProgramToClient({
        data: {
          programId: selectedProgram.id,
          clientId: selectedClientId,
          notes: coachNotes.trim() || undefined,
          scheduledFor: scheduledFor || undefined,
          dueAt: dueAt || undefined,
          recurrence,
        },
      })

      setAssignSuccess('Program assigned successfully!')

      // Update template summary list counters locally
      setPrograms(
        programs.map((p) =>
          p.id === selectedProgram.id ? { ...p, assignmentCount: p.assignmentCount + 1 } : p,
        ),
      )

      setTimeout(() => {
        setShowAssignModal(false)
      }, 2000)
    } catch (err: unknown) {
      console.error(err)
      setAssignError(
        err instanceof Error ? err.message : 'Could not assign program. Please try again.',
      )
    } finally {
      setAssigning(false)
    }
  }

  useEffect(() => {
    if (!showAssignModal) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowAssignModal(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showAssignModal])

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
        <p className="body-md text-[var(--on-surface-variant)] mt-4">Loading programs...</p>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8 py-2">
      {/* Top action header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/5 pb-6">
        <div>
          <div className="chip chip-cyan mb-2">WORKOUT PLANS</div>
          <h1 className="display-lg text-3xl font-black m-0 text-slate-900 dark:text-white uppercase">
            Workout Programs
          </h1>
          <p className="body-md text-[var(--on-surface-variant)] m-0">
            Create reusable workout templates and assign them to your clients.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/programs/new" className="btn btn-primary text-xs">
            <span className="material-symbols-outlined mr-1.5 text-base">add</span>
            Create Program
          </Link>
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

      {/* Program list */}
      {programs.length === 0 ? (
        <div className="card text-center py-16 border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.01] max-w-2xl mx-auto mt-6">
          <span className="material-symbols-outlined text-[var(--secondary-container)] text-6xl mb-4 animate-bounce">
            fitness_center
          </span>
          <h3 className="headline-lg font-black text-slate-900 dark:text-white text-xl">
            No workout programs yet
          </h3>
          <p className="body-md text-[var(--on-surface-variant)] text-sm max-w-md mx-auto mb-8 mt-2">
            Build reusable workout routines with target sets, reps, and notes to share with your
            clients.
          </p>
          <Link to="/programs/new" className="btn btn-primary text-xs px-4 py-2">
            Create Your First Program
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {programs.map((prog) => (
            <div
              key={prog.id}
              className="card relative overflow-hidden transition-all duration-300 border border-[var(--secondary-container)] shadow-[0_0_15px_rgba(0,238,252,0.03)] hover:shadow-[0_0_25px_rgba(0,238,252,0.08)] flex flex-col justify-between"
            >
              {/* Decorative cyan top line */}
              <div className="absolute top-0 left-0 w-full h-[3px] bg-[var(--secondary-container)]"></div>

              <div className="space-y-4">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <h3 className="headline-md font-black text-slate-900 dark:text-white text-lg tracking-tight uppercase line-clamp-1">
                      {prog.title}
                    </h3>
                    <p className="text-[10px] text-[var(--on-surface-variant)] uppercase tracking-wider mt-1">
                      ID: {prog.id.substring(5)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link
                      to="/programs/new"
                      search={{ programId: prog.id }}
                      className="btn p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/5 rounded text-slate-700 dark:text-white flex items-center justify-center"
                      title="Edit Program"
                      aria-label={`Edit ${prog.title}`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-sm">
                        edit
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteProgram(prog)}
                      className="btn p-1.5 bg-red-950/20 hover:bg-red-950/60 border border-red-900/30 rounded text-red-400 flex items-center justify-center"
                      title="Delete Program"
                      aria-label={`Delete ${prog.title}`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-sm">
                        delete
                      </span>
                    </button>
                  </div>
                </div>

                {prog.notes ? (
                  <p className="body-md text-[var(--on-surface-variant)] text-xs line-clamp-3 m-0 italic bg-slate-50 dark:bg-white/[0.02] p-2.5 rounded border border-slate-200 dark:border-white/5">
                    "{prog.notes}"
                  </p>
                ) : (
                  <p className="body-md text-slate-400 dark:text-white/20 text-xs m-0">
                    No instructions or coaching notes provided.
                  </p>
                )}

                {prog.progressionPlan && (
                  <p className="body-md text-[var(--secondary-container)] text-xs line-clamp-3 m-0 bg-[rgba(0,238,252,0.04)] p-2.5 rounded border border-[var(--secondary-container)]/20">
                    Progression: {prog.progressionPlan}
                  </p>
                )}

                {/* Specs Chips */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="chip chip-cyan py-0.5 px-2 text-[10px] flex items-center gap-1">
                    <span className="material-symbols-outlined text-[10px]">playlist_play</span>
                    {prog.exerciseCount} Exercises
                  </span>
                  <span className="chip py-0.5 px-2 text-[10px] flex items-center gap-1 bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/5 text-slate-700 dark:text-white">
                    <span className="material-symbols-outlined text-[10px]">person</span>
                    {prog.assignmentCount} Assignments
                  </span>
                </div>
              </div>

              {/* Assignment push button */}
              <div className="border-t border-slate-200 dark:border-white/5 pt-4 mt-6">
                <button
                  onClick={() => handleOpenAssignModal(prog)}
                  className="btn py-2 w-full text-xs font-bold bg-[var(--secondary-container)] hover:bg-[var(--secondary-container)]/90 text-white dark:text-black flex items-center justify-center gap-2 rounded-md transition-all shadow-[0_0_10px_rgba(0,238,252,0.2)]"
                >
                  <span className="material-symbols-outlined text-sm">send</span>
                  <span>Assign to Client</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Dialog: Assign Program to Client */}
      {showAssignModal && selectedProgram && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-program-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="card w-full max-w-md space-y-6 relative border border-[var(--secondary-container)] bg-white dark:bg-[#121212] shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/5 pb-3">
              <div>
                <span className="chip chip-cyan mb-1 text-[9px]">ASSIGN PROGRAM</span>
                <h2
                  id="assign-program-modal-title"
                  className="headline-md text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight"
                >
                  Assign to Client
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close assign program dialog"
                onClick={() => setShowAssignModal(false)}
                className="text-[var(--on-surface-variant)] hover:text-slate-900 dark:hover:text-white p-1"
              >
                <span aria-hidden="true" className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>

            {assignSuccess && (
              <div
                role="status"
                aria-live="polite"
                className="p-4 rounded-md bg-emerald-950/40 border border-emerald-900 text-emerald-300 body-md"
              >
                {assignSuccess}
              </div>
            )}

            {assignError && (
              <div
                role="alert"
                className="p-4 rounded-md bg-red-950/40 border border-red-900 text-red-300 body-md"
              >
                {assignError}
              </div>
            )}

            {!assignSuccess && (
              <form onSubmit={handleAssignProgram} className="space-y-4">
                <div className="p-3 bg-slate-50 dark:bg-white/5 rounded border border-slate-200 dark:border-white/5 space-y-1">
                  <p className="text-[10px] text-[var(--on-surface-variant)] uppercase tracking-wider m-0">
                    Program
                  </p>
                  <p className="body-md font-bold text-slate-900 dark:text-white m-0 text-sm">
                    {selectedProgram.title}
                  </p>
                  <p className="text-[11px] text-[var(--on-surface-variant)] m-0">
                    {selectedProgram.exerciseCount} exercises.
                  </p>
                </div>

                <div className="input-group">
                  <label
                    htmlFor="assign-program-client"
                    className="label-md text-xs text-[var(--on-surface-variant)]"
                  >
                    Select Client
                  </label>
                  {clients.length === 0 ? (
                    <div className="p-3 rounded bg-red-950/10 border border-red-900/20 text-red-300 text-xs">
                      No active clients. Go to <strong>Clients</strong> to invite clients first.
                    </div>
                  ) : (
                    <select
                      id="assign-program-client"
                      value={selectedClientId}
                      onChange={(e) => setSelectedClientId(e.target.value)}
                      className="input-field bg-[var(--surface-container-lowest)] text-slate-900 dark:text-white w-full"
                      required
                    >
                      {clients.map((c) => (
                        <option key={c.client.id} value={c.client.id}>
                          {c.client.name} ({c.client.email})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="input-group">
                  <label
                    htmlFor="assign-program-notes"
                    className="label-md text-xs text-[var(--on-surface-variant)]"
                  >
                    Notes for Client (Optional)
                  </label>
                  <textarea
                    id="assign-program-notes"
                    placeholder="Add notes or instructions (e.g. Focus on tempo on the eccentric phase)"
                    value={coachNotes}
                    onChange={(e) => setCoachNotes(e.target.value)}
                    className="input-field bg-[var(--surface-container-lowest)] text-slate-900 dark:text-white w-full min-h-[100px] resize-none text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="input-group">
                    <label
                      htmlFor="assign-program-scheduled"
                      className="label-md text-xs text-[var(--on-surface-variant)]"
                    >
                      Scheduled For
                    </label>
                    <input
                      id="assign-program-scheduled"
                      type="date"
                      value={scheduledFor}
                      onChange={(e) => setScheduledFor(e.target.value)}
                      className="input-field bg-[var(--surface-container-lowest)] text-slate-900 dark:text-white w-full"
                    />
                  </div>
                  <div className="input-group">
                    <label
                      htmlFor="assign-program-due"
                      className="label-md text-xs text-[var(--on-surface-variant)]"
                    >
                      Due Date
                    </label>
                    <input
                      id="assign-program-due"
                      type="date"
                      value={dueAt}
                      onChange={(e) => setDueAt(e.target.value)}
                      className="input-field bg-[var(--surface-container-lowest)] text-slate-900 dark:text-white w-full"
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label
                    htmlFor="assign-program-recurrence"
                    className="label-md text-xs text-[var(--on-surface-variant)]"
                  >
                    Recurrence
                  </label>
                  <select
                    id="assign-program-recurrence"
                    value={recurrence}
                    onChange={(e) =>
                      setRecurrence(e.target.value as 'none' | 'weekly' | 'biweekly' | 'monthly')
                    }
                    className="input-field bg-[var(--surface-container-lowest)] text-slate-900 dark:text-white w-full"
                  >
                    <option value="none">One-time</option>
                    <option value="weekly">Weekly</option>
                    <option value="biweekly">Every two weeks</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>

                <div className="flex gap-3 justify-end pt-2 border-t border-slate-200 dark:border-white/5">
                  <button
                    type="button"
                    onClick={() => setShowAssignModal(false)}
                    className="btn btn-secondary py-1.5 px-4 text-xs"
                    disabled={assigning}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn py-1.5 px-6 text-xs bg-[var(--secondary-container)] hover:bg-[var(--secondary-container)]/90 text-white dark:text-black font-bold"
                    disabled={assigning || clients.length === 0}
                  >
                    {assigning ? 'Assigning...' : 'Assign Program'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteProgram)}
        title="Delete Workout Program"
        description={
          pendingDeleteProgram
            ? `Are you sure you want to delete "${pendingDeleteProgram.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Program"
        loading={deletingProgram}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDeleteProgram(null)}
      />
    </div>
  )
}
