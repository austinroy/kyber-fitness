import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useUser } from '@clerk/tanstack-start'
import { useEffect, useState } from 'react'
import {
  getCurrentUserProfile,
  getExercisesList,
  createCustomExercise,
  updateCustomExercise,
  deleteCustomExercise,
  getTrainerClientsList,
  saveWorkoutSession,
  updateWorkoutSession,
  getWorkoutSessionDetails,
  getAssignedWorkoutProgramDetails,
} from '../../lib/actions'
import DatePicker from '../../components/DatePicker'
import ConfirmDialog from '../../components/ConfirmDialog'
import type {
  AssignedWorkoutProgramDetails,
  ExerciseRecord,
  TrainerClientRecord,
  UserRole,
  WorkoutSessionRecord,
} from '../../types/domain'
import type { ExerciseInput, SaveWorkoutSessionPayload, SetInput } from '../../types/workout-editor'

export const Route = createFileRoute('/workouts/new')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      assignmentId: (search.assignmentId as string) || undefined,
      sessionId: (search.sessionId as string) || undefined,
      clientId: (search.clientId as string) || undefined,
    }
  },
  component: LogWorkoutPage,
})

function LogWorkoutPage() {
  const { isLoaded, isSignedIn } = useUser()
  const navigate = useNavigate()
  const search = Route.useSearch()
  const assignmentId = search.assignmentId
  const editSessionId = search.sessionId
  const initialClientId = search.clientId

  // App & Load States
  const [loading, setLoading] = useState(true)
  const [role, setRole] = useState<UserRole>('individual')
  const [exercisesList, setExercisesList] = useState<ExerciseRecord[]>([])
  const [clientsList, setClientsList] = useState<TrainerClientRecord[]>([])
  const [assignmentLoading, setAssignmentLoading] = useState(false)

  // Selection states
  const [selectedClientId, setSelectedClientId] = useState(initialClientId || '')
  const [coachName, setCoachName] = useState('')
  const [programTitle, setProgramTitle] = useState('')

  // Form State
  const [title, setTitle] = useState('Workout')
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split('T')[0])
  const [durationMinutes, setDurationMinutes] = useState('')
  const [location, setLocation] = useState('')
  const [sessionNotes, setSessionNotes] = useState('')

  const [addedExercises, setAddedExercises] = useState<ExerciseInput[]>([])

  // Modal State for custom exercise (create or edit)
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [editingCustomExerciseId, setEditingCustomExerciseId] = useState<string | null>(null)
  const [customName, setCustomName] = useState('')
  const [customCategory, setCustomCategory] = useState('strength')
  const [customUnit, setCustomUnit] = useState('kg')
  const [customModalError, setCustomModalError] = useState('')
  const [customSaving, setCustomSaving] = useState(false)
  const [pendingDeleteExercise, setPendingDeleteExercise] = useState<ExerciseRecord | null>(null)
  const [deletingExercise, setDeletingExercise] = useState(false)

  // Search states
  const [searchQuery, setSearchQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      // 1. Fetch user role
      getCurrentUserProfile()
        .then((res) => {
          if (res && res.authenticated) {
            if (!res.user) {
              navigate({ to: '/onboarding/' })
              return
            }

            const user = res.user
            const userRole = user.role === 'trainer' ? 'trainer' : 'individual'

            setRole(userRole)

            // 2. Fetch exercises
            getExercisesList()
              .then((exs) => setExercisesList(exs || []))
              .catch(() => {})

            // 3. If trainer, fetch clients
            if (userRole === 'trainer') {
              getTrainerClientsList()
                .then((clients) => {
                  const active = clients?.filter((c) => c.status === 'active') || []
                  setClientsList(active)
                })
                .catch(() => {})
            }

            // 4. If editing an existing session, load its details
            if (editSessionId) {
              setAssignmentLoading(true)
              getWorkoutSessionDetails({
                data: {
                  sessionId: editSessionId,
                  clientId: initialClientId || undefined,
                },
              })
                .then((details: WorkoutSessionRecord) => {
                  setTitle(details.title)
                  setSessionDate(details.sessionDate)
                  setDurationMinutes(details.durationMinutes ? String(details.durationMinutes) : '')
                  setLocation(details.location || '')
                  setSessionNotes(details.notes || '')

                  const mapped: ExerciseInput[] = details.exercises.map((ex, idx) => ({
                    exerciseId: ex.exerciseId,
                    name: ex.name,
                    category: ex.category,
                    defaultUnit: ex.defaultUnit || 'kg',
                    notes: ex.notes || '',
                    blockName: '',
                    orderIndex: idx,
                    sets: ex.sets.map((s, sIdx) => ({
                      setNumber: sIdx + 1,
                      reps: s.reps != null ? String(s.reps) : '',
                      weight: s.weight != null ? String(s.weight) : '',
                      durationSeconds: s.durationSeconds != null ? String(s.durationSeconds) : '',
                      distance: s.distance != null ? String(s.distance) : '',
                      restSeconds: s.restSeconds != null ? String(s.restSeconds) : '',
                      intensity: s.intensity || '',
                      notes: s.notes || '',
                    })),
                  }))
                  setAddedExercises(mapped)
                })
                .catch((err: unknown) => {
                  console.error(err)
                  setError(
                    err instanceof Error ? err.message : 'Could not load workout session to edit.',
                  )
                })
                .finally(() => setAssignmentLoading(false))
            } else if (assignmentId && userRole === 'individual') {
              setAssignmentLoading(true)
              getAssignedWorkoutProgramDetails({ data: { assignmentId } })
                .then(({ assignment, program }: AssignedWorkoutProgramDetails) => {
                  setCoachName(assignment.trainerName)
                  setProgramTitle(program.title)
                  setTitle(program.title)
                  setSessionNotes(
                    `Assigned by Coach ${assignment.trainerName}: ${assignment.notes || program.notes || ''}`,
                  )

                  const prefilled = program.exercises.map((ex) => ({
                    exerciseId: ex.exerciseId,
                    name: ex.name,
                    category: ex.category,
                    defaultUnit: ex.defaultUnit || 'kg',
                    notes: [ex.blockName ? `${ex.blockName} block` : '', ex.notes || '']
                      .filter(Boolean)
                      .join(': '),
                    orderIndex: ex.orderIndex,
                    blockName: ex.blockName || '',
                    sets: ex.sets.map((s) => ({
                      setNumber: s.setNumber,
                      reps: s.reps?.toString() || '',
                      weight: s.weight?.toString() || '',
                      durationSeconds: s.durationSeconds?.toString() || '',
                      distance: s.distance?.toString() || '',
                      restSeconds: s.restSeconds?.toString() || '',
                      intensity: s.intensity || '',
                      notes: s.notes || '',
                    })),
                  }))
                  setAddedExercises(prefilled)
                })
                .catch((err: unknown) => {
                  console.error(err)
                  setError(
                    err instanceof Error ? err.message : 'Could not load this assigned routine.',
                  )
                })
                .finally(() => setAssignmentLoading(false))
            } else if (assignmentId && userRole === 'trainer') {
              setError(
                'Coach accounts cannot complete athlete program assignments from this screen.',
              )
            }

            setLoading(false)
          }
        })
        .catch(() => setLoading(false))
    }
  }, [isLoaded, isSignedIn, assignmentId, editSessionId, initialClientId])

  const handleAddExercise = (ex: ExerciseRecord) => {
    const alreadyAdded = addedExercises.some((item) => item.exerciseId === ex.id)
    if (alreadyAdded) {
      setError(`"${ex.name}" is already in this workout. Add sets to the existing exercise card.`)
      return
    }
    setError('')
    const newEx: ExerciseInput = {
      exerciseId: ex.id,
      name: ex.name,
      category: ex.category,
      defaultUnit: ex.defaultUnit || 'kg',
      notes: '',
      blockName: '',
      orderIndex: addedExercises.length,
      sets: [
        {
          setNumber: 1,
          reps: ex.category === 'cardio' ? '' : '10',
          weight: ex.category === 'cardio' ? '' : '60',
          durationSeconds: ex.category === 'cardio' ? '600' : '',
          distance: ex.category === 'cardio' ? '1.5' : '',
          restSeconds: '60',
          intensity: '',
          notes: '',
        },
      ],
    }
    setAddedExercises([...addedExercises, newEx])
    setSearchQuery('')
  }

  const handleOpenCreateCustomModal = () => {
    setEditingCustomExerciseId(null)
    setCustomName('')
    setCustomCategory('strength')
    setCustomUnit('kg')
    setCustomModalError('')
    setShowCustomModal(true)
  }

  const handleOpenEditCustomModal = (ex: ExerciseRecord, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingCustomExerciseId(ex.id)
    setCustomName(ex.name)
    setCustomCategory(ex.category || 'strength')
    setCustomUnit(ex.defaultUnit || 'kg')
    setCustomModalError('')
    setShowCustomModal(true)
  }

  const handleRequestDeleteCustomExercise = (ex: ExerciseRecord, e: React.MouseEvent) => {
    e.stopPropagation()
    setPendingDeleteExercise(ex)
  }

  const handleConfirmDeleteCustomExercise = async () => {
    if (!pendingDeleteExercise) return
    const ex = pendingDeleteExercise

    setDeletingExercise(true)
    try {
      const res = await deleteCustomExercise({ data: { exerciseId: ex.id } })
      if (res && res.success) {
        setExercisesList((prev) => prev.filter((item) => item.id !== ex.id))
        setAddedExercises((prev) =>
          prev
            .filter((item) => item.exerciseId !== ex.id)
            .map((item, idx) => ({ ...item, orderIndex: idx })),
        )
        setPendingDeleteExercise(null)
      }
    } catch (err: unknown) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Could not delete custom exercise.')
    } finally {
      setDeletingExercise(false)
    }
  }

  const handleRemoveExercise = (idx: number) => {
    const updated = addedExercises.filter((_, i) => i !== idx)
    // Recalculate order indices
    const normalized = updated.map((ex, i) => ({ ...ex, orderIndex: i }))
    setAddedExercises(normalized)
  }

  const handleAddSet = (exIdx: number) => {
    const ex = addedExercises[exIdx]
    const lastSet = ex.sets[ex.sets.length - 1]
    const newSet: SetInput = {
      setNumber: ex.sets.length + 1,
      // copy previous set specs for convenience
      reps: lastSet?.reps || '10',
      weight: lastSet?.weight || '60',
      durationSeconds: lastSet?.durationSeconds || '',
      distance: lastSet?.distance || '',
      restSeconds: lastSet?.restSeconds || '60',
      intensity: lastSet?.intensity || '',
      notes: '',
    }
    const updated = [...addedExercises]
    updated[exIdx].sets.push(newSet)
    setAddedExercises(updated)
  }

  const handleRemoveSet = (exIdx: number, setIdx: number) => {
    const updated = [...addedExercises]
    updated[exIdx].sets = updated[exIdx].sets.filter((_, i) => i !== setIdx)
    // Re-index set numbers
    updated[exIdx].sets = updated[exIdx].sets.map((set, i) => ({ ...set, setNumber: i + 1 }))
    setAddedExercises(updated)
  }

  const handleSetChange = (exIdx: number, setIdx: number, field: keyof SetInput, value: string) => {
    const updated = [...addedExercises]
    updated[exIdx].sets[setIdx] = {
      ...updated[exIdx].sets[setIdx],
      [field]: value,
    }
    setAddedExercises(updated)
  }

  const handleCreateCustomExercise = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = customName.trim()
    if (!trimmedName || customSaving) return

    setCustomSaving(true)
    setCustomModalError('')

    try {
      if (editingCustomExerciseId) {
        const res = await updateCustomExercise({
          data: {
            exerciseId: editingCustomExerciseId,
            name: trimmedName,
            category: customCategory,
            defaultUnit: customUnit,
          },
        })
        if (res && res.success) {
          const updatedEx: ExerciseRecord = res.exercise
          setExercisesList((prev) =>
            prev.map((item) => (item.id === editingCustomExerciseId ? updatedEx : item)),
          )
          setAddedExercises((prev) =>
            prev.map((item) =>
              item.exerciseId === editingCustomExerciseId
                ? {
                    ...item,
                    name: updatedEx.name,
                    category: updatedEx.category,
                    defaultUnit: updatedEx.defaultUnit || 'kg',
                  }
                : item,
            ),
          )
          setCustomName('')
          setEditingCustomExerciseId(null)
          setShowCustomModal(false)
        }
      } else {
        const res = await createCustomExercise({
          data: {
            name: trimmedName,
            category: customCategory,
            defaultUnit: customUnit,
          },
        })
        if (res && res.success) {
          const newEx: ExerciseRecord = res.exercise || {
            id: res.exerciseId,
            name: trimmedName,
            category: customCategory,
            defaultUnit: customUnit,
            isGlobal: 0,
          }
          setExercisesList([newEx, ...exercisesList])
          handleAddExercise(newEx)

          setCustomName('')
          setEditingCustomExerciseId(null)
          setShowCustomModal(false)
        }
      }
    } catch (err: unknown) {
      console.error(err)
      setCustomModalError(err instanceof Error ? err.message : 'Failed to save custom exercise.')
    } finally {
      setCustomSaving(false)
    }
  }

  const handleSave = async () => {
    if (saving) return

    if (!title.trim()) {
      setError('Please enter a workout title.')
      return
    }

    if (addedExercises.length === 0) {
      setError('Please add at least one exercise to your workout.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const exercisesPayload = addedExercises.map((ex, idx) => ({
        exerciseId: ex.exerciseId,
        notes: ex.notes || undefined,
        orderIndex: idx,
        sets: ex.sets.map((s, sIdx) => ({
          setNumber: sIdx + 1,
          reps: s.reps ? parseInt(s.reps) : undefined,
          weight: s.weight ? parseFloat(s.weight) : undefined,
          durationSeconds: s.durationSeconds ? parseInt(s.durationSeconds) : undefined,
          distance: s.distance ? parseFloat(s.distance) : undefined,
          restSeconds: s.restSeconds ? parseInt(s.restSeconds) : undefined,
          intensity: s.intensity || undefined,
          notes: s.notes || undefined,
        })),
      }))

      if (editSessionId) {
        await updateWorkoutSession({
          data: {
            sessionId: editSessionId,
            title: title.trim(),
            sessionDate,
            durationMinutes: durationMinutes ? parseInt(durationMinutes) : undefined,
            location: location || undefined,
            notes: sessionNotes || undefined,
            clientId: selectedClientId || undefined,
            exercises: exercisesPayload,
          },
        })
        navigate({
          to: '/workouts/$sessionId',
          params: { sessionId: editSessionId },
        })
      } else {
        const payload: SaveWorkoutSessionPayload = {
          title: title.trim(),
          sessionDate,
          durationMinutes: durationMinutes ? parseInt(durationMinutes) : undefined,
          location: location || undefined,
          notes: sessionNotes || undefined,
          clientId: selectedClientId || undefined,
          assignmentId: assignmentId || undefined,
          exercises: exercisesPayload,
        }

        await saveWorkoutSession({ data: payload })
        navigate({ to: '/workouts/' })
      }
    } catch (err: unknown) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Failed to save workout session.')
      setSaving(false)
    }
  }

  useEffect(() => {
    if (!showCustomModal) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowCustomModal(false)
        setEditingCustomExerciseId(null)
        setCustomModalError('')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showCustomModal])

  if (loading || assignmentLoading) {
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
        <p className="body-md text-[var(--on-surface-variant)] mt-4">
          {assignmentLoading ? 'Loading assigned workout...' : 'Loading workout editor...'}
        </p>
      </div>
    )
  }

  const filteredExercises = exercisesList.filter(
    (ex) =>
      ex.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ex.category.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 py-2">
      {/* Detail Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 dark:border-white/5 pb-4">
        <div>
          <div className="chip chip-cyan mb-1">WORKOUTS</div>
          <h1 className="headline-lg font-black text-slate-900 dark:text-white m-0">
            {editSessionId ? 'EDIT WORKOUT' : 'LOG WORKOUT'}
          </h1>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() =>
              editSessionId
                ? navigate({ to: '/workouts/$sessionId', params: { sessionId: editSessionId } })
                : navigate({ to: '/workouts/' })
            }
            className="btn btn-secondary text-xs py-2 px-4"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={`btn btn-primary text-xs py-2 px-4 ${saving ? 'btn-disabled' : ''}`}
          >
            {saving ? 'Saving...' : editSessionId ? 'Save Changes' : 'Save Workout'}
          </button>
        </div>
      </div>

      {coachName && programTitle && (
        <div className="card border border-[var(--secondary-container)] bg-[rgba(0,238,252,0.02)] p-4 rounded-md flex items-center gap-3 animate-pulse">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[var(--secondary-container)]"
          >
            sports
          </span>
          <div>
            <p className="body-md font-bold text-slate-900 dark:text-white text-sm m-0">
              ASSIGNED BY COACH
            </p>
            <p className="body-md text-[var(--on-surface-variant)] text-xs m-0">
              You are logging{' '}
              <strong className="text-slate-900 dark:text-white">"{programTitle}"</strong>, assigned
              by Coach <strong className="text-slate-900 dark:text-white">{coachName}</strong>.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-md bg-red-950/40 border border-red-900 text-red-300 body-md"
        >
          {error}
        </div>
      )}

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Form: Session Configurations & Search */}
        <div className="lg:col-span-1 space-y-6">
          {/* Trainer Client Selection */}
          {role === 'trainer' && (
            <div className="card space-y-4">
              <h2 className="headline-md text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[var(--secondary-container)]"
                >
                  assignment_ind
                </span>
                Client
              </h2>
              <div className="input-group">
                <label
                  htmlFor="workout-client-select"
                  className="label-md text-xs text-[var(--on-surface-variant)]"
                >
                  Log for
                </label>
                <select
                  id="workout-client-select"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="input-field w-full"
                >
                  <option value="">Myself (personal workout)</option>
                  {clientsList.map((c) => (
                    <option key={c.client.id} value={c.client.id}>
                      {c.client.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Session details */}
          <div className="card space-y-4">
            <h2 className="headline-md text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[var(--primary-container)]"
              >
                tune
              </span>
              Workout Details
            </h2>

            <div className="input-group">
              <label
                htmlFor="workout-title"
                className="label-md text-xs text-[var(--on-surface-variant)]"
              >
                Workout Title
              </label>
              <input
                id="workout-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="input-field"
                placeholder="e.g. Upper Body Strength"
              />
            </div>

            <div className="input-group">
              <label
                htmlFor="workout-date"
                className="label-md text-xs text-[var(--on-surface-variant)]"
              >
                Date
              </label>
              <DatePicker id="workout-date" value={sessionDate} onChange={setSessionDate} />
            </div>

            <div className="input-group">
              <label
                htmlFor="workout-duration"
                className="label-md text-xs text-[var(--on-surface-variant)]"
              >
                Duration (min)
              </label>
              <input
                id="workout-duration"
                type="number"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="input-field"
                placeholder="e.g. 60"
              />
            </div>

            <div className="input-group">
              <label
                htmlFor="workout-location"
                className="label-md text-xs text-[var(--on-surface-variant)]"
              >
                Location
              </label>
              <input
                id="workout-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="input-field"
                placeholder="e.g. Gold's Gym"
              />
            </div>

            <div className="input-group">
              <label
                htmlFor="workout-notes"
                className="label-md text-xs text-[var(--on-surface-variant)]"
              >
                Notes
              </label>
              <textarea
                id="workout-notes"
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                className="input-field min-h-[60px]"
                placeholder="How did the session go, energy levels, focus areas..."
              />
            </div>
          </div>

          {/* Exercise Search & Quick Create */}
          <div className="card space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/5 pb-2">
              <h2 className="headline-md text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[var(--primary-container)]"
                >
                  search
                </span>
                Add Exercise
              </h2>
              <button
                type="button"
                onClick={handleOpenCreateCustomModal}
                className="btn btn-secondary py-0.5 px-2 text-[10px]"
              >
                + Custom
              </button>
            </div>

            <input
              type="text"
              aria-label="Search exercises"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exercises..."
              className="input-field w-full"
            />

            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
              {filteredExercises.length === 0 ? (
                <p className="body-md text-xs text-[var(--on-surface-variant)] text-center py-4">
                  No matching exercises. Click "+ Custom" to create one.
                </p>
              ) : (
                filteredExercises.map((ex) => {
                  const isAlreadyInSession = addedExercises.some(
                    (item) => item.exerciseId === ex.id,
                  )
                  const isCustom = ex.isGlobal === 0 || Boolean(ex.createdByUserId)
                  return (
                    <div
                      key={ex.id}
                      className={`w-full flex justify-between items-center gap-2 p-2.5 rounded-md text-left border transition-all text-xs ${
                        isAlreadyInSession
                          ? 'border-lime-600/30 dark:border-[#D4FF00]/30 bg-lime-500/5 dark:bg-[#D4FF00]/5 text-slate-500 dark:text-white/50'
                          : 'border-slate-200 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/[0.04] text-slate-900 dark:text-white'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isAlreadyInSession}
                        onClick={() => handleAddExercise(ex)}
                        className={`min-w-0 flex-1 text-left bg-transparent border-0 p-0 ${
                          isAlreadyInSession ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        <div className="font-semibold truncate flex items-center gap-1.5">
                          <span className="truncate">{ex.name}</span>
                          {isAlreadyInSession && (
                            <span className="text-[9px] font-mono font-bold text-lime-700 dark:text-[#D4FF00] uppercase">
                              (Added)
                            </span>
                          )}
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="chip py-0 px-2 text-[8px]">{ex.category}</span>
                        {isCustom && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => handleOpenEditCustomModal(ex, e)}
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition"
                              title="Edit custom exercise"
                              aria-label={`Edit ${ex.name}`}
                            >
                              <span
                                aria-hidden="true"
                                className="material-symbols-outlined text-sm"
                              >
                                edit
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleRequestDeleteCustomExercise(ex, e)}
                              className="p-1 rounded hover:bg-red-500/10 text-slate-400 dark:text-zinc-500 hover:text-red-500 transition"
                              title="Delete custom exercise"
                              aria-label={`Delete ${ex.name}`}
                            >
                              <span
                                aria-hidden="true"
                                className="material-symbols-outlined text-sm"
                              >
                                delete
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: Exercises Added Editor */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="headline-md text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[var(--primary-container)]"
            >
              fitness_center
            </span>
            Exercises & Sets
          </h2>

          {addedExercises.length === 0 ? (
            <div className="card text-center py-20 border-dashed">
              <span className="material-symbols-outlined text-slate-300 dark:text-white/10 text-5xl mb-2">
                playlist_add
              </span>
              <p className="body-md text-[var(--on-surface-variant)]">
                No exercises added yet. Use the search panel on the left to add exercises to your
                workout.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {addedExercises.map((ex, exIdx) => (
                <div key={exIdx} className="card space-y-4 relative">
                  {/* Remove Exercise Button */}
                  <button
                    type="button"
                    aria-label={`Remove ${ex.name}`}
                    onClick={() => handleRemoveExercise(exIdx)}
                    className="absolute top-4 right-4 text-slate-500 dark:text-zinc-400 hover:text-red-500 cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-xl">
                      delete
                    </span>
                  </button>

                  {/* Header */}
                  <div className="border-b border-slate-200 dark:border-white/5 pb-2 pr-8 flex flex-wrap items-center gap-2">
                    <span className="chip py-0 px-2 text-[8px] bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-white/50">
                      EX #{exIdx + 1}
                    </span>
                    <select
                      aria-label={`Change exercise ${exIdx + 1}`}
                      value={ex.exerciseId}
                      onChange={(e) => {
                        const nextId = e.target.value
                        if (
                          addedExercises.some(
                            (item, idx) => idx !== exIdx && item.exerciseId === nextId,
                          )
                        ) {
                          setError('That exercise is already included in this workout.')
                          return
                        }
                        const found = exercisesList.find((item) => item.id === nextId)
                        if (!found) return
                        setError('')
                        const updated = [...addedExercises]
                        updated[exIdx] = {
                          ...updated[exIdx],
                          exerciseId: found.id,
                          name: found.name,
                          category: found.category,
                          defaultUnit: found.defaultUnit || 'kg',
                        }
                        setAddedExercises(updated)
                      }}
                      className="headline-md font-bold text-slate-900 dark:text-white text-sm sm:text-base m-0 bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-white/10 rounded px-1.5 py-0.5 cursor-pointer focus:outline-none focus:border-[var(--primary-container)]"
                    >
                      {exercisesList.map((optionEx) => {
                        const usedElsewhere = addedExercises.some(
                          (item, idx) => idx !== exIdx && item.exerciseId === optionEx.id,
                        )
                        return (
                          <option
                            key={optionEx.id}
                            value={optionEx.id}
                            disabled={usedElsewhere}
                            className="bg-white dark:bg-[#111622] text-slate-900 dark:text-white"
                          >
                            {optionEx.name}
                            {usedElsewhere ? ' (Already added)' : ''}
                          </option>
                        )
                      })}
                    </select>
                    <span className="chip chip-cyan py-0.5 px-2 text-[8px]">{ex.category}</span>
                  </div>

                  {/* Individual Exercise Notes */}
                  <div className="input-group">
                    <input
                      type="text"
                      aria-label={`Notes for ${ex.name}`}
                      value={ex.notes}
                      onChange={(e) => {
                        const updated = [...addedExercises]
                        updated[exIdx].notes = e.target.value
                        setAddedExercises(updated)
                      }}
                      className="input-field py-1 text-xs"
                      placeholder="Add exercise-specific notes (e.g., bar weight included, band color...)"
                    />
                  </div>

                  {/* Sets inputs */}
                  <div className="overflow-x-auto -mx-1 px-1">
                    <table className="w-full text-left border-collapse text-xs min-w-[540px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/5 text-[var(--on-surface-variant)]">
                          <th className="py-2 w-10">Set</th>
                          {ex.category === 'cardio' ? (
                            <>
                              <th className="py-2 w-28">Duration (sec)</th>
                              <th className="py-2 w-28">Distance ({ex.defaultUnit})</th>
                            </>
                          ) : (
                            <>
                              <th className="py-2 w-24">Reps</th>
                              <th className="py-2 w-28">Weight ({ex.defaultUnit})</th>
                            </>
                          )}
                          <th className="py-2 w-24">Rest (sec)</th>
                          <th className="py-2 w-24">Intensity</th>
                          <th className="py-2">Set Notes</th>
                          <th className="py-2 w-8"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {ex.sets.map((set, setIdx) => (
                          <tr
                            key={setIdx}
                            className="border-b border-slate-100 dark:border-white/[0.01]"
                          >
                            <td className="py-2 font-bold text-slate-900 dark:text-white text-center">
                              #{set.setNumber}
                            </td>

                            {ex.category === 'cardio' ? (
                              <>
                                <td className="py-1">
                                  <input
                                    type="number"
                                    aria-label={`${ex.name} set ${set.setNumber} duration in seconds`}
                                    value={set.durationSeconds}
                                    onChange={(e) =>
                                      handleSetChange(
                                        exIdx,
                                        setIdx,
                                        'durationSeconds',
                                        e.target.value,
                                      )
                                    }
                                    className="input-field py-1 px-2 text-xs w-20 text-center"
                                    placeholder="secs"
                                  />
                                </td>
                                <td className="py-1">
                                  <input
                                    type="number"
                                    step="0.01"
                                    aria-label={`${ex.name} set ${set.setNumber} distance in ${ex.defaultUnit}`}
                                    value={set.distance}
                                    onChange={(e) =>
                                      handleSetChange(exIdx, setIdx, 'distance', e.target.value)
                                    }
                                    className="input-field py-1 px-2 text-xs w-20 text-center"
                                    placeholder="dist"
                                  />
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="py-1">
                                  <input
                                    type="number"
                                    aria-label={`${ex.name} set ${set.setNumber} reps`}
                                    value={set.reps}
                                    onChange={(e) =>
                                      handleSetChange(exIdx, setIdx, 'reps', e.target.value)
                                    }
                                    className="input-field py-1 px-2 text-xs w-16 text-center"
                                    placeholder="reps"
                                  />
                                </td>
                                <td className="py-1">
                                  <input
                                    type="number"
                                    step="0.1"
                                    aria-label={`${ex.name} set ${set.setNumber} weight in ${ex.defaultUnit}`}
                                    value={set.weight}
                                    onChange={(e) =>
                                      handleSetChange(exIdx, setIdx, 'weight', e.target.value)
                                    }
                                    className="input-field py-1 px-2 text-xs w-20 text-center"
                                    placeholder="kg"
                                  />
                                </td>
                              </>
                            )}

                            <td className="py-1">
                              <input
                                type="number"
                                aria-label={`${ex.name} set ${set.setNumber} rest in seconds`}
                                value={set.restSeconds}
                                onChange={(e) =>
                                  handleSetChange(exIdx, setIdx, 'restSeconds', e.target.value)
                                }
                                className="input-field py-1 px-2 text-xs w-16 text-center"
                                placeholder="secs"
                              />
                            </td>
                            <td className="py-1">
                              <input
                                type="text"
                                aria-label={`${ex.name} set ${set.setNumber} intensity`}
                                value={set.intensity}
                                onChange={(e) =>
                                  handleSetChange(exIdx, setIdx, 'intensity', e.target.value)
                                }
                                className="input-field py-1 px-2 text-xs w-16 text-center"
                                placeholder="RPE/pace"
                              />
                            </td>
                            <td className="py-1">
                              <input
                                type="text"
                                aria-label={`${ex.name} set ${set.setNumber} notes`}
                                value={set.notes}
                                onChange={(e) =>
                                  handleSetChange(exIdx, setIdx, 'notes', e.target.value)
                                }
                                className="input-field py-1 px-2 text-xs w-full"
                                placeholder="Warmup, drop set..."
                              />
                            </td>
                            <td className="py-1 text-center">
                              {ex.sets.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={`Remove set ${set.setNumber} from ${ex.name}`}
                                  onClick={() => handleRemoveSet(exIdx, setIdx)}
                                  className="text-slate-500 dark:text-zinc-400 hover:text-red-500 cursor-pointer p-1"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="material-symbols-outlined text-sm"
                                  >
                                    close
                                  </span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddSet(exIdx)}
                    className="btn btn-secondary py-1 w-full text-xs"
                  >
                    <span className="material-symbols-outlined text-sm mr-1">add</span>
                    Add Set
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Custom Exercise Modal */}
      {showCustomModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workout-custom-exercise-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="card max-w-md w-full p-6 border-slate-200 dark:border-white/10 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/5 pb-2">
              <h3
                id="workout-custom-exercise-title"
                className="headline-md text-lg font-bold text-slate-900 dark:text-white"
              >
                {editingCustomExerciseId ? 'Edit Custom Exercise' : 'Create Custom Exercise'}
              </h3>
              <button
                type="button"
                aria-label="Close custom exercise dialog"
                onClick={() => {
                  setShowCustomModal(false)
                  setEditingCustomExerciseId(null)
                  setCustomModalError('')
                }}
                className="text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white p-1"
              >
                <span aria-hidden="true" className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>

            {customModalError && (
              <div
                role="alert"
                className="p-3 rounded-md bg-red-950/40 border border-red-900 text-red-300 text-xs"
              >
                {customModalError}
              </div>
            )}

            <form onSubmit={handleCreateCustomExercise} className="space-y-4">
              <div className="input-group">
                <label
                  htmlFor="workout-custom-ex-name"
                  className="label-md text-xs text-[var(--on-surface-variant)]"
                >
                  Exercise Name
                </label>
                <input
                  id="workout-custom-ex-name"
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Incline Dumbbell Bench Press"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="input-group">
                  <label
                    htmlFor="workout-custom-ex-category"
                    className="label-md text-xs text-[var(--on-surface-variant)]"
                  >
                    Category
                  </label>
                  <select
                    id="workout-custom-ex-category"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    className="input-field text-xs"
                  >
                    <option value="strength">Strength</option>
                    <option value="cardio">Cardio</option>
                    <option value="bodyweight">Bodyweight</option>
                    <option value="mobility">Mobility</option>
                  </select>
                </div>
                <div className="input-group">
                  <label
                    htmlFor="workout-custom-ex-unit"
                    className="label-md text-xs text-[var(--on-surface-variant)]"
                  >
                    Default Unit
                  </label>
                  <select
                    id="workout-custom-ex-unit"
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                    className="input-field text-xs"
                  >
                    <option value="kg">kg (weight)</option>
                    <option value="lbs">lbs (weight)</option>
                    <option value="km">km (cardio)</option>
                    <option value="miles">miles (cardio)</option>
                    <option value="m">meters (cardio)</option>
                    <option value="reps">reps (bodyweight)</option>
                    <option value="seconds">seconds (duration)</option>
                    <option value="minutes">minutes (duration)</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={customSaving}
                className={`btn btn-primary w-full py-2.5 text-xs ${customSaving ? 'btn-disabled' : ''}`}
              >
                {customSaving
                  ? 'Saving...'
                  : editingCustomExerciseId
                    ? 'Save Exercise Changes'
                    : 'Save & Add Exercise'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteExercise)}
        title="Delete Custom Exercise"
        description={
          pendingDeleteExercise
            ? `Are you sure you want to delete custom exercise "${pendingDeleteExercise.name}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Exercise"
        loading={deletingExercise}
        onConfirm={handleConfirmDeleteCustomExercise}
        onCancel={() => setPendingDeleteExercise(null)}
      />
    </div>
  )
}
