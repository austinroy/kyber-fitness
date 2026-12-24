import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useUser } from '@clerk/tanstack-start'
import { useEffect, useState } from 'react'
import ConfirmDialog from '../../components/ConfirmDialog'
import {
  getCurrentUserProfile,
  getExercisesList,
  createCustomExercise,
  updateCustomExercise,
  deleteCustomExercise,
  saveWorkoutProgram,
  getWorkoutProgramDetails,
} from '../../lib/actions'
import type { ExerciseRecord, WorkoutProgramDetails } from '../../types/domain'
import type {
  ExerciseInput,
  MoveDirection,
  SaveWorkoutProgramPayload,
  SetInput,
} from '../../types/workout-editor'

export const Route = createFileRoute('/programs/new')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      programId: (search.programId as string) || undefined,
    }
  },
  component: ProgramBuilderPage,
})

function ProgramBuilderPage() {
  const { isLoaded, isSignedIn } = useUser()
  const navigate = useNavigate()
  const search = Route.useSearch()
  const programId = search.programId

  // Load baseline states
  const [loading, setLoading] = useState(true)
  const [exercisesList, setExercisesList] = useState<ExerciseRecord[]>([])

  // Form State
  const [title, setTitle] = useState('')
  const [programNotes, setProgramNotes] = useState('')
  const [progressionPlan, setProgressionPlan] = useState('')
  const [addedExercises, setAddedExercises] = useState<ExerciseInput[]>([])

  // Search & custom exercise states
  const [searchQuery, setSearchQuery] = useState('')
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [editingCustomExerciseId, setEditingCustomExerciseId] = useState<string | null>(null)
  const [customName, setCustomName] = useState('')
  const [customCategory, setCustomCategory] = useState('strength')
  const [customUnit, setCustomUnit] = useState('kg')
  const [customModalError, setCustomModalError] = useState('')
  const [customSaving, setCustomSaving] = useState(false)
  const [pendingDeleteExercise, setPendingDeleteExercise] = useState<ExerciseRecord | null>(null)
  const [deletingExercise, setDeletingExercise] = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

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
                navigate({ to: '/dashboard' }) // Individuals cannot build programs
              } else {
                // Fetch exercises list
                getExercisesList()
                  .then((exs) => setExercisesList(exs || []))
                  .catch(() => {})

                // Fetch details if editing
                if (programId) {
                  getWorkoutProgramDetails({ data: { programId } })
                    .then((details: WorkoutProgramDetails) => {
                      setTitle(details.title)
                      setProgramNotes(details.notes || '')
                      setProgressionPlan(details.progressionPlan || '')

                      const mapped = details.exercises.map((ex) => ({
                        exerciseId: ex.exerciseId,
                        name: ex.name,
                        category: ex.category,
                        defaultUnit: ex.defaultUnit || 'kg',
                        notes: ex.notes || '',
                        blockName: ex.blockName || '',
                        orderIndex: ex.orderIndex,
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
                      setAddedExercises(mapped)
                    })
                    .catch((err) => {
                      console.error(err)
                      setError('Failed to load program template.')
                    })
                }

                setLoading(false)
              }
            } else {
              navigate({ to: '/onboarding' })
            }
          })
          .catch(() => setLoading(false))
      }
    }
  }, [isLoaded, isSignedIn, programId])

  const handleAddExercise = (ex: ExerciseRecord) => {
    const alreadyAdded = addedExercises.some((item) => item.exerciseId === ex.id)
    if (alreadyAdded) {
      setError(`"${ex.name}" is already in this program. Add sets to the existing exercise card.`)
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

  const handleOpenEditCustomModal = (ex: ExerciseRecord) => {
    setEditingCustomExerciseId(ex.id)
    setCustomName(ex.name)
    setCustomCategory(ex.category || 'strength')
    setCustomUnit(ex.defaultUnit || 'kg')
    setCustomModalError('')
    setShowCustomModal(true)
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
    const normalized = updated.map((ex, i) => ({ ...ex, orderIndex: i }))
    setAddedExercises(normalized)
  }

  const handleMoveExercise = (idx: number, direction: MoveDirection) => {
    if (direction === 'up' && idx === 0) return
    if (direction === 'down' && idx === addedExercises.length - 1) return

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1
    const updated = [...addedExercises]

    // Swap
    const temp = updated[idx]
    updated[idx] = updated[targetIdx]
    updated[targetIdx] = temp

    // Normalize orderIndex
    const normalized = updated.map((ex, i) => ({ ...ex, orderIndex: i }))
    setAddedExercises(normalized)
  }

  const handleAddSet = (exIdx: number) => {
    const ex = addedExercises[exIdx]
    const lastSet = ex.sets[ex.sets.length - 1]
    const newSet: SetInput = {
      setNumber: ex.sets.length + 1,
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

  const handleExerciseNotesChange = (exIdx: number, value: string) => {
    const updated = [...addedExercises]
    updated[exIdx].notes = value
    setAddedExercises(updated)
  }

  const handleExerciseBlockChange = (exIdx: number, value: string) => {
    const updated = [...addedExercises]
    updated[exIdx].blockName = value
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

  const handleSaveProgram = async () => {
    if (!title.trim()) {
      setError('Please provide a title for this program template.')
      return
    }
    if (addedExercises.length === 0) {
      setError('Please add at least one exercise to the program template.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const payload: SaveWorkoutProgramPayload = {
        programId: programId || undefined,
        title: title.trim(),
        notes: programNotes.trim() || undefined,
        progressionPlan: progressionPlan.trim() || undefined,
        exercises: addedExercises.map((ex) => ({
          exerciseId: ex.exerciseId,
          notes: ex.notes || undefined,
          blockName: ex.blockName || undefined,
          orderIndex: ex.orderIndex,
          sets: ex.sets.map((s) => ({
            setNumber: s.setNumber,
            reps: s.reps ? parseInt(s.reps) : undefined,
            weight: s.weight ? parseFloat(s.weight) : undefined,
            durationSeconds: s.durationSeconds ? parseInt(s.durationSeconds) : undefined,
            distance: s.distance ? parseFloat(s.distance) : undefined,
            restSeconds: s.restSeconds ? parseInt(s.restSeconds) : undefined,
            intensity: s.intensity || undefined,
            notes: s.notes || undefined,
          })),
        })),
      }

      await saveWorkoutProgram({ data: payload })
      navigate({ to: '/programs' })
    } catch (err: unknown) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Could not save program.')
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
        <p className="body-md text-[var(--on-surface-variant)] mt-4">Loading program builder...</p>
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
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 dark:border-white/5 pb-4">
        <div>
          <div className="chip chip-cyan mb-1">WORKOUT PLANS</div>
          <h1 className="headline-lg font-black text-slate-900 dark:text-white m-0 uppercase">
            {programId ? 'Edit Program' : 'New Program'}
          </h1>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate({ to: '/programs' })}
            className="btn btn-secondary text-xs py-2 px-4"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveProgram}
            disabled={saving}
            className={`btn btn-primary text-xs py-2 px-4 ${saving ? 'btn-disabled' : ''}`}
          >
            {saving ? 'Saving...' : 'Save Program'}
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

      {/* Main Form Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left column: Catalog search & Custom register */}
        <div className="lg:col-span-1 space-y-6">
          <div className="card space-y-4">
            <h3 className="headline-md text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-[var(--primary-container)]">
                search
              </span>
              Exercises
            </h3>

            <div className="input-group">
              <input
                type="text"
                aria-label="Search exercises"
                placeholder="Search exercises..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-field w-full"
              />
            </div>

            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {filteredExercises.map((ex) => {
                const isAlreadyInProgram = addedExercises.some((item) => item.exerciseId === ex.id)
                const isCustom = ex.isGlobal === 0 || Boolean(ex.createdByUserId)
                return (
                  <div
                    key={ex.id}
                    className={`flex justify-between items-center gap-2 p-3 rounded-md transition-colors border ${
                      isAlreadyInProgram
                        ? 'bg-lime-500/5 dark:bg-[#D4FF00]/5 border-lime-600/30 dark:border-[#D4FF00]/30'
                        : 'bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border-slate-200 dark:border-white/5'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="body-md font-bold text-slate-900 dark:text-white text-sm m-0 truncate">
                        {ex.name}
                      </p>
                      <span className="text-[10px] text-[var(--on-surface-variant)] capitalize">
                        {ex.category} • Default {ex.defaultUnit || 'kg'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isCustom && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenEditCustomModal(ex)}
                            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition"
                            title="Edit custom exercise"
                            aria-label={`Edit ${ex.name}`}
                          >
                            <span className="material-symbols-outlined text-sm">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteExercise(ex)}
                            className="p-1.5 rounded hover:bg-red-500/10 text-slate-400 dark:text-zinc-500 hover:text-red-500 transition"
                            title="Delete custom exercise"
                            aria-label={`Delete ${ex.name}`}
                          >
                            <span className="material-symbols-outlined text-sm">delete</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={isAlreadyInProgram}
                        aria-label={
                          isAlreadyInProgram ? `${ex.name} already added` : `Add ${ex.name}`
                        }
                        onClick={() => handleAddExercise(ex)}
                        className={`btn py-1 px-2.5 text-xs rounded-md flex items-center ${
                          isAlreadyInProgram
                            ? 'bg-slate-200 dark:bg-white/5 text-slate-500 dark:text-zinc-500 cursor-not-allowed'
                            : 'bg-[var(--primary-container)]/10 hover:bg-[var(--primary-container)]/20 text-[var(--primary-container)] border border-[var(--primary-container)]/20'
                        }`}
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-sm">
                          {isAlreadyInProgram ? 'check' : 'add'}
                        </span>
                      </button>
                    </div>
                  </div>
                )
              })}
              {filteredExercises.length === 0 && (
                <p className="body-md text-[var(--on-surface-variant)] text-xs text-center py-4">
                  No matching exercises found.
                </p>
              )}
            </div>

            <div className="border-t border-slate-200 dark:border-white/5 pt-4">
              <button
                type="button"
                onClick={handleOpenCreateCustomModal}
                className="btn btn-secondary w-full py-2 flex items-center justify-center gap-2 text-xs"
              >
                <span className="material-symbols-outlined text-sm">add_circle</span>
                <span>Add Custom Exercise</span>
              </button>
            </div>

            <div className="input-group">
              <label
                htmlFor="program-progression-plan"
                className="label-md text-xs text-[var(--on-surface-variant)]"
              >
                Progression Plan
              </label>
              <textarea
                id="program-progression-plan"
                placeholder="e.g., Add 2.5kg weekly while RPE stays below 8, then deload after week 4."
                value={progressionPlan}
                onChange={(e) => setProgressionPlan(e.target.value)}
                className="input-field w-full min-h-[110px] resize-none"
              />
            </div>
          </div>

          <div className="card space-y-4">
            <h2 className="headline-md text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[var(--secondary-container)]"
              >
                info
              </span>
              Program Details
            </h2>

            <div className="input-group">
              <label
                htmlFor="program-title"
                className="label-md text-xs text-[var(--on-surface-variant)]"
              >
                Program Title
              </label>
              <input
                id="program-title"
                type="text"
                placeholder="e.g., Push Day Hypertrophy"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="input-field w-full"
              />
            </div>

            <div className="input-group">
              <label
                htmlFor="program-notes"
                className="label-md text-xs text-[var(--on-surface-variant)]"
              >
                Notes
              </label>
              <textarea
                id="program-notes"
                placeholder="Write overall guidelines or warm-up instructions here..."
                value={programNotes}
                onChange={(e) => setProgramNotes(e.target.value)}
                className="input-field w-full min-h-[120px] resize-none"
              />
            </div>
          </div>
        </div>

        {/* Right column: Routine Constructor */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="headline-md text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-[var(--secondary-container)]">
                assignment_turned_in
              </span>
              Workout Plan
            </h3>
            <span className="chip chip-cyan">{addedExercises.length} exercises added</span>
          </div>

          {addedExercises.length === 0 ? (
            <div className="card text-center py-16 border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.01]">
              <span className="material-symbols-outlined text-[var(--secondary-container)] text-5xl mb-3 animate-pulse">
                playlist_add
              </span>
              <h4 className="headline-md font-bold text-slate-700 dark:text-white/70 text-lg">
                No exercises added yet
              </h4>
              <p className="body-md text-[var(--on-surface-variant)] text-sm max-w-sm mx-auto">
                Add exercises from the list on the left to build your workout program.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {addedExercises.map((ex, exIdx) => (
                <div
                  key={`${ex.exerciseId}-${exIdx}`}
                  className="card p-5 relative overflow-hidden transition-all duration-300 border border-[var(--secondary-container)] shadow-[0_0_15px_rgba(0,238,252,0.05)]"
                >
                  {/* Decorative glowing gradient border indicator */}
                  <div className="absolute top-0 left-0 w-1 h-full bg-[var(--secondary-container)]"></div>

                  <div className="flex justify-between items-start gap-4 mb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="chip py-0.5 px-2 text-[10px] bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white font-bold">
                          {exIdx + 1}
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
                              setError('That exercise is already included in this program.')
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
                          className="headline-md text-slate-900 dark:text-white font-black text-base sm:text-lg m-0 uppercase tracking-tight bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-white/10 rounded px-1.5 py-0.5 cursor-pointer focus:outline-none focus:border-[var(--secondary-container)]"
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
                                className="bg-white dark:bg-[#111622] text-slate-900 dark:text-white normal-case"
                              >
                                {optionEx.name}
                                {usedElsewhere ? ' (Already added)' : ''}
                              </option>
                            )
                          })}
                        </select>
                        <span className="chip chip-cyan py-0.5 px-2 text-[9px] uppercase font-semibold">
                          {ex.category}
                        </span>
                      </div>
                      <p className="text-[10px] text-[var(--on-surface-variant)] m-0 mt-1 capitalize">
                        {ex.blockName ? `${ex.blockName} block • ` : ''}Default Unit:{' '}
                        {ex.defaultUnit}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      {/* Sort ordering arrows */}
                      <button
                        type="button"
                        aria-label={`Move ${ex.name} up`}
                        onClick={() => handleMoveExercise(exIdx, 'up')}
                        disabled={exIdx === 0}
                        className="btn py-1 px-2 text-xs bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-white disabled:opacity-30 rounded-md"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-sm">
                          arrow_upward
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${ex.name} down`}
                        onClick={() => handleMoveExercise(exIdx, 'down')}
                        disabled={exIdx === addedExercises.length - 1}
                        className="btn py-1 px-2 text-xs bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-white disabled:opacity-30 rounded-md"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-sm">
                          arrow_downward
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${ex.name}`}
                        onClick={() => handleRemoveExercise(exIdx)}
                        className="btn py-1 px-2 text-xs bg-red-950/40 hover:bg-red-950/80 border border-red-900/40 text-red-400 rounded-md ml-2"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-sm">
                          delete
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Sets Editor Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[500px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/5 text-[10px] text-[var(--on-surface-variant)] uppercase tracking-wider">
                          <th className="py-2 pl-2 w-12 text-center">Set</th>
                          {ex.category !== 'cardio' && <th className="py-2 w-20">Reps</th>}
                          {ex.category !== 'cardio' && (
                            <th className="py-2 w-24">Weight ({ex.defaultUnit})</th>
                          )}
                          {ex.category === 'cardio' && (
                            <th className="py-2 w-24">Duration (sec)</th>
                          )}
                          {ex.category === 'cardio' && (
                            <th className="py-2 w-24">Distance ({ex.defaultUnit})</th>
                          )}
                          <th className="py-2 w-20">Rest (sec)</th>
                          <th className="py-2 w-24">Intensity</th>
                          <th className="py-2 pr-2">Instruction Note</th>
                          <th className="py-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {ex.sets.map((set, setIdx) => (
                          <tr
                            key={setIdx}
                            className="border-b border-slate-200 dark:border-white/5 text-sm align-middle hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-2 text-center font-bold text-[var(--secondary-container)] pl-2">
                              {set.setNumber}
                            </td>

                            {ex.category !== 'cardio' && (
                              <td className="py-1">
                                <input
                                  type="number"
                                  value={set.reps}
                                  onChange={(e) =>
                                    handleSetChange(exIdx, setIdx, 'reps', e.target.value)
                                  }
                                  className="w-16 bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-white border border-slate-200 dark:border-white/5 rounded px-2 py-1 text-center text-xs"
                                  placeholder="10"
                                />
                              </td>
                            )}

                            {ex.category !== 'cardio' && (
                              <td className="py-1">
                                <input
                                  type="number"
                                  value={set.weight}
                                  onChange={(e) =>
                                    handleSetChange(exIdx, setIdx, 'weight', e.target.value)
                                  }
                                  className="w-20 bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-white border border-slate-200 dark:border-white/5 rounded px-2 py-1 text-center text-xs"
                                  placeholder="60"
                                  step="any"
                                />
                              </td>
                            )}

                            {ex.category === 'cardio' && (
                              <td className="py-1">
                                <input
                                  type="number"
                                  value={set.durationSeconds}
                                  onChange={(e) =>
                                    handleSetChange(
                                      exIdx,
                                      setIdx,
                                      'durationSeconds',
                                      e.target.value,
                                    )
                                  }
                                  className="w-20 bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-white border border-slate-200 dark:border-white/5 rounded px-2 py-1 text-center text-xs"
                                  placeholder="600"
                                />
                              </td>
                            )}

                            {ex.category === 'cardio' && (
                              <td className="py-1">
                                <input
                                  type="number"
                                  value={set.distance}
                                  onChange={(e) =>
                                    handleSetChange(exIdx, setIdx, 'distance', e.target.value)
                                  }
                                  className="w-20 bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-white border border-slate-200 dark:border-white/5 rounded px-2 py-1 text-center text-xs"
                                  placeholder="1.5"
                                  step="any"
                                />
                              </td>
                            )}

                            <td className="py-1">
                              <input
                                type="number"
                                value={set.restSeconds}
                                onChange={(e) =>
                                  handleSetChange(exIdx, setIdx, 'restSeconds', e.target.value)
                                }
                                className="w-16 bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-white border border-slate-200 dark:border-white/5 rounded px-2 py-1 text-center text-xs"
                                placeholder="60"
                              />
                            </td>

                            <td className="py-1">
                              <input
                                type="text"
                                value={set.intensity}
                                onChange={(e) =>
                                  handleSetChange(exIdx, setIdx, 'intensity', e.target.value)
                                }
                                className="w-20 bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-white border border-slate-200 dark:border-white/5 rounded px-2 py-1 text-left text-xs"
                                placeholder={ex.category === 'cardio' ? 'Pace' : 'RPE 8'}
                              />
                            </td>

                            <td className="py-1">
                              <input
                                type="text"
                                value={set.notes}
                                onChange={(e) =>
                                  handleSetChange(exIdx, setIdx, 'notes', e.target.value)
                                }
                                className="w-full bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-white border border-slate-200 dark:border-white/5 rounded px-2 py-1 text-left text-xs"
                                placeholder="e.g. Slow negative pace"
                              />
                            </td>

                            <td className="py-1 text-right pr-2">
                              {ex.sets.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={`Remove set ${set.setNumber} from ${ex.name}`}
                                  onClick={() => handleRemoveSet(exIdx, setIdx)}
                                  className="text-red-400 hover:text-red-500 flex items-center justify-center p-1"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="material-symbols-outlined text-xs"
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

                  {/* Add set and specific exercise guidelines */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mt-4 pt-3 border-t border-slate-200 dark:border-white/5">
                    <button
                      type="button"
                      onClick={() => handleAddSet(exIdx)}
                      className="btn py-1 px-3 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-900 dark:text-white rounded-md text-xs flex items-center gap-1.5"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-xs">
                        add
                      </span>
                      <span>Add Set</span>
                    </button>

                    <div className="w-full md:max-w-xl grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="text"
                        aria-label={`Block name for ${ex.name}`}
                        placeholder="Block name, e.g. Warmup, Superset A"
                        value={ex.blockName}
                        onChange={(e) => handleExerciseBlockChange(exIdx, e.target.value)}
                        className="bg-transparent text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-zinc-400 border-b border-slate-200 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/20 focus:border-[var(--secondary-container)] w-full py-1 text-xs transition-colors"
                      />
                      <input
                        type="text"
                        aria-label={`Coaching notes for ${ex.name}`}
                        placeholder="Exercise notes or coaching cues..."
                        value={ex.notes}
                        onChange={(e) => handleExerciseNotesChange(exIdx, e.target.value)}
                        className="bg-transparent text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-zinc-400 border-b border-slate-200 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/20 focus:border-[var(--secondary-container)] w-full py-1 text-xs transition-colors"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Custom Exercise Creator */}
      {showCustomModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="program-custom-exercise-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="card w-full max-w-md space-y-6 relative border border-slate-200 dark:border-white/10 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/5 pb-3">
              <h2
                id="program-custom-exercise-title"
                className="headline-md text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"
              >
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[var(--primary-container)]"
                >
                  {editingCustomExerciseId ? 'edit' : 'add_box'}
                </span>
                {editingCustomExerciseId ? 'Edit Custom Exercise' : 'Create Custom Exercise'}
              </h2>
              <button
                type="button"
                aria-label="Close custom exercise dialog"
                onClick={() => {
                  setShowCustomModal(false)
                  setEditingCustomExerciseId(null)
                  setCustomModalError('')
                }}
                className="text-slate-500 dark:text-[var(--on-surface-variant)] hover:text-slate-900 dark:hover:text-white p-1"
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
                  htmlFor="program-custom-ex-name"
                  className="label-md text-xs text-[var(--on-surface-variant)]"
                >
                  Exercise Name
                </label>
                <input
                  id="program-custom-ex-name"
                  type="text"
                  placeholder="e.g., Barbell Zercher Squat"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="input-field w-full"
                  required
                />
              </div>

              <div className="input-group">
                <label
                  htmlFor="program-custom-ex-category"
                  className="label-md text-xs text-[var(--on-surface-variant)]"
                >
                  Category
                </label>
                <select
                  id="program-custom-ex-category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="input-field w-full"
                >
                  <option value="strength">Strength</option>
                  <option value="cardio">Cardio</option>
                  <option value="bodyweight">Bodyweight</option>
                  <option value="mobility">Mobility</option>
                </select>
              </div>

              <div className="input-group">
                <label
                  htmlFor="program-custom-ex-unit"
                  className="label-md text-xs text-[var(--on-surface-variant)]"
                >
                  Default Unit
                </label>
                <select
                  id="program-custom-ex-unit"
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  className="input-field w-full"
                >
                  <option value="kg">Kilograms (kg)</option>
                  <option value="lbs">Pounds (lbs)</option>
                  <option value="km">Kilometers (km)</option>
                  <option value="miles">Miles (mi)</option>
                </select>
              </div>

              <div className="flex gap-3 justify-end pt-2 border-t border-slate-200 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomModal(false)
                    setEditingCustomExerciseId(null)
                    setCustomModalError('')
                  }}
                  className="btn btn-secondary py-1.5 px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={customSaving}
                  className={`btn btn-primary py-1.5 px-4 text-xs ${customSaving ? 'btn-disabled' : ''}`}
                >
                  {customSaving
                    ? 'Saving...'
                    : editingCustomExerciseId
                      ? 'Save Changes'
                      : 'Create & Add'}
                </button>
              </div>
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
