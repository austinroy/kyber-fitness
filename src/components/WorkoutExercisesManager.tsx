import { useEffect, useRef, useState } from 'react'
import ConfirmDialog from './ConfirmDialog'
import type { WorkoutSessionExerciseRecord, WorkoutSetRecord } from '../types/domain'
import type {
  PersistWorkoutExercisePayload,
  WorkoutExercisesManagerProps,
} from './WorkoutExercisesManager.types'

interface SetDraft {
  reps: string
  weight: string
  durationSeconds: string
  distance: string
  restSeconds: string
  intensity: string
  notes: string
}

type PendingDeleteTarget =
  | { type: 'exercise'; exercise: WorkoutSessionExerciseRecord }
  | { type: 'set'; exercise: WorkoutSessionExerciseRecord; set: WorkoutSetRecord }

function parseOptionalInt(value: string): number | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const parsed = Number.parseInt(trimmed, 10)
  return Number.isNaN(parsed) ? undefined : parsed
}

function parseOptionalFloat(value: string): number | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const parsed = Number.parseFloat(trimmed)
  return Number.isNaN(parsed) ? undefined : parsed
}

function toPersistPayload(
  exercises: WorkoutSessionExerciseRecord[],
): PersistWorkoutExercisePayload[] {
  return exercises.map((exercise, exerciseIndex) => ({
    exerciseId: exercise.exerciseId,
    notes: exercise.notes || undefined,
    orderIndex: exerciseIndex,
    sets: exercise.sets.map((set, setIndex) => ({
      setNumber: setIndex + 1,
      reps: set.reps ?? undefined,
      weight: set.weight ?? undefined,
      durationSeconds: set.durationSeconds ?? undefined,
      distance: set.distance ?? undefined,
      restSeconds: set.restSeconds ?? undefined,
      intensity: set.intensity || undefined,
      notes: set.notes || undefined,
    })),
  }))
}

export default function WorkoutExercisesManager({
  session,
  saving = false,
  headingLevel = 'h3',
  onSaveExercises,
}: WorkoutExercisesManagerProps) {
  const ExerciseHeading = headingLevel
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null)
  const [draftExerciseNotes, setDraftExerciseNotes] = useState('')

  const [editingSetKey, setEditingSetKey] = useState<string | null>(null)
  const [draftSet, setDraftSet] = useState<SetDraft>({
    reps: '',
    weight: '',
    durationSeconds: '',
    distance: '',
    restSeconds: '',
    intensity: '',
    notes: '',
  })

  const [addingSetForExerciseId, setAddingSetForExerciseId] = useState<string | null>(null)
  const [newSetDraft, setNewSetDraft] = useState<SetDraft>({
    reps: '',
    weight: '',
    durationSeconds: '',
    distance: '',
    restSeconds: '',
    intensity: '',
    notes: '',
  })

  const [pendingDelete, setPendingDelete] = useState<PendingDeleteTarget | null>(null)
  const [localError, setLocalError] = useState('')

  const exerciseNotesInputRef = useRef<HTMLInputElement>(null)
  const editSetFirstInputRef = useRef<HTMLInputElement>(null)
  const newSetFirstInputRef = useRef<HTMLInputElement>(null)
  const triggerButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const pendingFocusKeyRef = useRef<string | null>(null)

  useEffect(() => {
    if (editingExerciseId) {
      exerciseNotesInputRef.current?.focus()
    }
  }, [editingExerciseId])

  useEffect(() => {
    if (editingSetKey) {
      editSetFirstInputRef.current?.focus()
    }
  }, [editingSetKey])

  useEffect(() => {
    if (addingSetForExerciseId) {
      newSetFirstInputRef.current?.focus()
    }
  }, [addingSetForExerciseId])

  useEffect(() => {
    const key = pendingFocusKeyRef.current
    if (!key) return
    pendingFocusKeyRef.current = null
    const target = triggerButtonRefs.current[key]
    if (target?.isConnected) {
      target.focus()
    }
  }, [editingExerciseId, editingSetKey, addingSetForExerciseId])

  const startEditExercise = (exercise: WorkoutSessionExerciseRecord) => {
    setLocalError('')
    setEditingExerciseId(exercise.id)
    setDraftExerciseNotes(exercise.notes || '')
  }

  const handleSaveExercise = async (exercise: WorkoutSessionExerciseRecord) => {
    setLocalError('')
    const nextExercises = toPersistPayload(session.exercises).map((item, idx) =>
      session.exercises[idx].id === exercise.id
        ? {
            ...item,
            notes: draftExerciseNotes.trim() || undefined,
          }
        : item,
    )

    await onSaveExercises(nextExercises)
    pendingFocusKeyRef.current = `edit-exercise:${exercise.id}`
    setEditingExerciseId(null)
  }

  const startEditSet = (exerciseId: string, set: WorkoutSetRecord) => {
    setLocalError('')
    setAddingSetForExerciseId(null)
    setEditingSetKey(`${exerciseId}:${set.id}`)
    setDraftSet({
      reps: set.reps != null ? String(set.reps) : '',
      weight: set.weight != null ? String(set.weight) : '',
      durationSeconds: set.durationSeconds != null ? String(set.durationSeconds) : '',
      distance: set.distance != null ? String(set.distance) : '',
      restSeconds: set.restSeconds != null ? String(set.restSeconds) : '',
      intensity: set.intensity || '',
      notes: set.notes || '',
    })
  }

  const handleSaveSet = async (exercise: WorkoutSessionExerciseRecord, set: WorkoutSetRecord) => {
    setLocalError('')
    const nextExercises = toPersistPayload(session.exercises).map((item, exIdx) => {
      if (session.exercises[exIdx].id !== exercise.id) return item
      return {
        ...item,
        sets: item.sets.map((existingSet, setIdx) => {
          if (exercise.sets[setIdx].id !== set.id) return existingSet
          return {
            setNumber: setIdx + 1,
            reps: parseOptionalInt(draftSet.reps),
            weight: parseOptionalFloat(draftSet.weight),
            durationSeconds: parseOptionalInt(draftSet.durationSeconds),
            distance: parseOptionalFloat(draftSet.distance),
            restSeconds: parseOptionalInt(draftSet.restSeconds),
            intensity: draftSet.intensity.trim() || undefined,
            notes: draftSet.notes.trim() || undefined,
          }
        }),
      }
    })

    await onSaveExercises(nextExercises)
    pendingFocusKeyRef.current = `edit-set:${exercise.id}:${set.id}`
    setEditingSetKey(null)
  }

  const startAddSet = (exercise: WorkoutSessionExerciseRecord) => {
    setLocalError('')
    setEditingSetKey(null)
    const lastSet = exercise.sets[exercise.sets.length - 1]
    setAddingSetForExerciseId(exercise.id)
    setNewSetDraft({
      reps:
        lastSet?.reps != null ? String(lastSet.reps) : exercise.category === 'cardio' ? '' : '10',
      weight:
        lastSet?.weight != null
          ? String(lastSet.weight)
          : exercise.category === 'cardio'
            ? ''
            : '60',
      durationSeconds:
        lastSet?.durationSeconds != null
          ? String(lastSet.durationSeconds)
          : exercise.category === 'cardio'
            ? '600'
            : '',
      distance:
        lastSet?.distance != null
          ? String(lastSet.distance)
          : exercise.category === 'cardio'
            ? '1.5'
            : '',
      restSeconds: lastSet?.restSeconds != null ? String(lastSet.restSeconds) : '60',
      intensity: lastSet?.intensity || '',
      notes: '',
    })
  }

  const handleSaveNewSet = async (exercise: WorkoutSessionExerciseRecord) => {
    setLocalError('')
    const nextExercises = toPersistPayload(session.exercises).map((item, exIdx) => {
      if (session.exercises[exIdx].id !== exercise.id) return item
      return {
        ...item,
        sets: [
          ...item.sets,
          {
            setNumber: item.sets.length + 1,
            reps: parseOptionalInt(newSetDraft.reps),
            weight: parseOptionalFloat(newSetDraft.weight),
            durationSeconds: parseOptionalInt(newSetDraft.durationSeconds),
            distance: parseOptionalFloat(newSetDraft.distance),
            restSeconds: parseOptionalInt(newSetDraft.restSeconds),
            intensity: newSetDraft.intensity.trim() || undefined,
            notes: newSetDraft.notes.trim() || undefined,
          },
        ],
      }
    })

    await onSaveExercises(nextExercises)
    pendingFocusKeyRef.current = `add-set:${exercise.id}`
    setAddingSetForExerciseId(null)
  }

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return
    setLocalError('')

    if (pendingDelete.type === 'exercise') {
      const remaining = session.exercises.filter((ex) => ex.id !== pendingDelete.exercise.id)
      await onSaveExercises(toPersistPayload(remaining))
      if (editingExerciseId === pendingDelete.exercise.id) {
        setEditingExerciseId(null)
      }
      setPendingDelete(null)
      return
    }

    const nextExercises = toPersistPayload(session.exercises).map((item, exIdx) => {
      const sourceExercise = session.exercises[exIdx]
      if (sourceExercise.id !== pendingDelete.exercise.id) return item
      return {
        ...item,
        sets: item.sets
          .filter((_, setIdx) => sourceExercise.sets[setIdx].id !== pendingDelete.set.id)
          .map((s, idx) => ({ ...s, setNumber: idx + 1 })),
      }
    })

    await onSaveExercises(nextExercises)
    if (editingSetKey === `${pendingDelete.exercise.id}:${pendingDelete.set.id}`) {
      setEditingSetKey(null)
    }
    setPendingDelete(null)
  }

  if (session.exercises.length === 0) {
    return (
      <div className="p-6 rounded-md border border-dashed border-slate-200 dark:border-white/10 text-center">
        <p className="body-md text-xs text-[var(--on-surface-variant)] m-0">
          No exercises in this workout yet. Use Edit Workout to add exercises.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {localError && (
        <div
          role="alert"
          className="p-3 text-xs rounded bg-red-950/40 border border-red-900 text-red-300"
        >
          {localError}
        </div>
      )}

      {session.exercises.map((exercise, exerciseIndex) => {
        const isEditingExercise = editingExerciseId === exercise.id
        const isCardio = exercise.category === 'cardio'

        return (
          <div
            key={exercise.id}
            className="p-3 sm:p-4 rounded-md border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/[0.02] space-y-3"
          >
            {/* Exercise Header */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 border-b border-slate-200 dark:border-white/5 pb-2.5">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="label-md text-xs text-slate-600 dark:text-zinc-400">
                  #{exerciseIndex + 1}
                </span>
                <ExerciseHeading className="headline-md text-slate-900 dark:text-white font-bold text-base m-0 break-words">
                  {exercise.name}
                </ExerciseHeading>
                <span className="chip chip-cyan py-0.5 px-2 text-[10px]">{exercise.category}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isEditingExercise ? (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveExercise(exercise)}
                      aria-label={`Save notes for ${exercise.name}`}
                      className="btn btn-primary min-h-[28px] py-1.5 px-2.5 text-[11px]"
                    >
                      {saving ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        pendingFocusKeyRef.current = `edit-exercise:${exercise.id}`
                        setEditingExerciseId(null)
                        setLocalError('')
                      }}
                      aria-label={`Cancel editing ${exercise.name}`}
                      className="btn btn-secondary min-h-[28px] py-1.5 px-2.5 text-[11px]"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      ref={(el) => {
                        triggerButtonRefs.current[`edit-exercise:${exercise.id}`] = el
                      }}
                      type="button"
                      disabled={saving}
                      onClick={() => startEditExercise(exercise)}
                      aria-label={`Edit ${exercise.name}`}
                      className="btn btn-secondary min-h-[28px] py-1.5 px-2.5 text-[11px]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setPendingDelete({ type: 'exercise', exercise })}
                      aria-label={`Delete ${exercise.name}`}
                      className="btn btn-danger min-h-[28px] py-1.5 px-2.5 text-[11px]"
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Exercise Notes */}
            {isEditingExercise ? (
              <div className="input-group">
                <label
                  htmlFor={`exercise-notes-${exercise.id}`}
                  className="label-md text-[10px] text-[var(--on-surface-variant)]"
                >
                  Exercise Notes
                </label>
                <input
                  ref={exerciseNotesInputRef}
                  id={`exercise-notes-${exercise.id}`}
                  type="text"
                  value={draftExerciseNotes}
                  onChange={(event) => setDraftExerciseNotes(event.target.value)}
                  placeholder="Add exercise notes..."
                  className="input-field py-1.5 text-xs"
                />
              </div>
            ) : (
              exercise.notes && (
                <p className="body-md text-xs text-[var(--on-surface-variant)] m-0 italic">
                  Note: {exercise.notes}
                </p>
              )
            )}

            {/* Sets Table */}
            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full text-left border-collapse text-xs min-w-[620px]">
                <caption className="sr-only">{exercise.name} sets</caption>
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/5 text-[var(--on-surface-variant)]">
                    <th scope="col" className="py-2 font-semibold w-12">
                      Set
                    </th>
                    {isCardio ? (
                      <>
                        <th scope="col" className="py-2 font-semibold">
                          Duration
                        </th>
                        <th scope="col" className="py-2 font-semibold">
                          Distance
                        </th>
                      </>
                    ) : (
                      <>
                        <th scope="col" className="py-2 font-semibold">
                          Reps
                        </th>
                        <th scope="col" className="py-2 font-semibold">
                          Weight
                        </th>
                      </>
                    )}
                    <th scope="col" className="py-2 font-semibold">
                      Rest
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      Intensity
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      Notes
                    </th>
                    <th scope="col" className="py-2 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {exercise.sets.map((set) => {
                    const rowKey = `${exercise.id}:${set.id}`
                    const isEditingSet = editingSetKey === rowKey

                    return (
                      <tr
                        key={set.id}
                        className="border-b border-slate-100 dark:border-white/[0.02] hover:bg-slate-100/60 dark:hover:bg-white/[0.01]"
                      >
                        <th scope="row" className="py-2 font-bold text-slate-900 dark:text-white">
                          #{set.setNumber}
                        </th>

                        {isCardio ? (
                          <>
                            <td className="py-1.5 pr-2">
                              {isEditingSet ? (
                                <input
                                  ref={editSetFirstInputRef}
                                  type="number"
                                  aria-label={`${exercise.name} set ${set.setNumber} duration in seconds`}
                                  value={draftSet.durationSeconds}
                                  onChange={(e) =>
                                    setDraftSet((prev) => ({
                                      ...prev,
                                      durationSeconds: e.target.value,
                                    }))
                                  }
                                  className="input-field py-1 px-2 text-xs w-20"
                                  placeholder="secs"
                                />
                              ) : (
                                <span className="text-[var(--on-surface)]">
                                  {set.durationSeconds
                                    ? `${Math.floor(set.durationSeconds / 60)}m ${set.durationSeconds % 60}s`
                                    : '--'}
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 pr-2">
                              {isEditingSet ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  aria-label={`${exercise.name} set ${set.setNumber} distance`}
                                  value={draftSet.distance}
                                  onChange={(e) =>
                                    setDraftSet((prev) => ({ ...prev, distance: e.target.value }))
                                  }
                                  className="input-field py-1 px-2 text-xs w-20"
                                  placeholder={exercise.defaultUnit || 'km'}
                                />
                              ) : (
                                <span className="text-[var(--on-surface)]">
                                  {set.distance
                                    ? `${set.distance} ${exercise.defaultUnit || 'km'}`
                                    : '--'}
                                </span>
                              )}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-1.5 pr-2">
                              {isEditingSet ? (
                                <input
                                  ref={editSetFirstInputRef}
                                  type="number"
                                  aria-label={`${exercise.name} set ${set.setNumber} reps`}
                                  value={draftSet.reps}
                                  onChange={(e) =>
                                    setDraftSet((prev) => ({ ...prev, reps: e.target.value }))
                                  }
                                  className="input-field py-1 px-2 text-xs w-16"
                                  placeholder="reps"
                                />
                              ) : (
                                <span className="text-[var(--on-surface)]">{set.reps ?? '--'}</span>
                              )}
                            </td>
                            <td className="py-1.5 pr-2">
                              {isEditingSet ? (
                                <input
                                  type="number"
                                  step="0.1"
                                  aria-label={`${exercise.name} set ${set.setNumber} weight`}
                                  value={draftSet.weight}
                                  onChange={(e) =>
                                    setDraftSet((prev) => ({ ...prev, weight: e.target.value }))
                                  }
                                  className="input-field py-1 px-2 text-xs w-20"
                                  placeholder={exercise.defaultUnit || 'kg'}
                                />
                              ) : (
                                <span className="text-[var(--on-surface)]">
                                  {set.weight
                                    ? `${set.weight} ${exercise.defaultUnit || 'kg'}`
                                    : '--'}
                                </span>
                              )}
                            </td>
                          </>
                        )}

                        <td className="py-1.5 pr-2">
                          {isEditingSet ? (
                            <input
                              type="number"
                              aria-label={`${exercise.name} set ${set.setNumber} rest in seconds`}
                              value={draftSet.restSeconds}
                              onChange={(e) =>
                                setDraftSet((prev) => ({ ...prev, restSeconds: e.target.value }))
                              }
                              className="input-field py-1 px-2 text-xs w-16"
                              placeholder="secs"
                            />
                          ) : (
                            <span className="text-slate-600 dark:text-zinc-400">
                              {set.restSeconds ? `${set.restSeconds}s` : '--'}
                            </span>
                          )}
                        </td>

                        <td className="py-1.5 pr-2">
                          {isEditingSet ? (
                            <input
                              type="text"
                              aria-label={`${exercise.name} set ${set.setNumber} intensity`}
                              value={draftSet.intensity}
                              onChange={(e) =>
                                setDraftSet((prev) => ({ ...prev, intensity: e.target.value }))
                              }
                              className="input-field py-1 px-2 text-xs w-20"
                              placeholder="RPE"
                            />
                          ) : (
                            <span className="text-slate-700 dark:text-zinc-300">
                              {set.intensity || '--'}
                            </span>
                          )}
                        </td>

                        <td className="py-1.5 pr-2">
                          {isEditingSet ? (
                            <input
                              type="text"
                              aria-label={`${exercise.name} set ${set.setNumber} notes`}
                              value={draftSet.notes}
                              onChange={(e) =>
                                setDraftSet((prev) => ({ ...prev, notes: e.target.value }))
                              }
                              className="input-field py-1 px-2 text-xs w-full min-w-[110px]"
                              placeholder="Notes"
                            />
                          ) : (
                            <span className="text-slate-600 dark:text-zinc-400 italic">
                              {set.notes || '--'}
                            </span>
                          )}
                        </td>

                        <td className="py-1.5 text-right whitespace-nowrap">
                          {isEditingSet ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleSaveSet(exercise, set)}
                                aria-label={`Save set ${set.setNumber} of ${exercise.name}`}
                                className="btn btn-primary min-h-[28px] py-1.5 px-2.5 text-[11px]"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  pendingFocusKeyRef.current = `edit-set:${exercise.id}:${set.id}`
                                  setEditingSetKey(null)
                                }}
                                aria-label={`Cancel editing set ${set.setNumber} of ${exercise.name}`}
                                className="btn btn-secondary min-h-[28px] py-1.5 px-2.5 text-[11px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                ref={(el) => {
                                  triggerButtonRefs.current[`edit-set:${exercise.id}:${set.id}`] =
                                    el
                                }}
                                type="button"
                                disabled={saving}
                                onClick={() => startEditSet(exercise.id, set)}
                                aria-label={`Edit set ${set.setNumber} of ${exercise.name}`}
                                className="btn btn-secondary min-h-[28px] py-1.5 px-2.5 text-[11px]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => setPendingDelete({ type: 'set', exercise, set })}
                                aria-label={`Delete set ${set.setNumber} of ${exercise.name}`}
                                className="btn btn-danger min-h-[28px] py-1.5 px-2.5 text-[11px]"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}

                  {/* Inline Add Set Row */}
                  {addingSetForExerciseId === exercise.id && (
                    <tr className="border-b border-slate-100 dark:border-white/[0.02] bg-lime-500/5 dark:bg-[#D4FF00]/5">
                      <th scope="row" className="py-2 font-bold text-lime-700 dark:text-[#D4FF00]">
                        #{exercise.sets.length + 1}
                      </th>
                      {isCardio ? (
                        <>
                          <td className="py-1.5 pr-2">
                            <input
                              ref={newSetFirstInputRef}
                              type="number"
                              aria-label={`New set duration in seconds for ${exercise.name}`}
                              value={newSetDraft.durationSeconds}
                              onChange={(e) =>
                                setNewSetDraft((prev) => ({
                                  ...prev,
                                  durationSeconds: e.target.value,
                                }))
                              }
                              className="input-field py-1 px-2 text-xs w-20"
                              placeholder="secs"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              step="0.01"
                              aria-label={`New set distance for ${exercise.name}`}
                              value={newSetDraft.distance}
                              onChange={(e) =>
                                setNewSetDraft((prev) => ({ ...prev, distance: e.target.value }))
                              }
                              className="input-field py-1 px-2 text-xs w-20"
                              placeholder={exercise.defaultUnit || 'km'}
                            />
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-1.5 pr-2">
                            <input
                              ref={newSetFirstInputRef}
                              type="number"
                              aria-label={`New set reps for ${exercise.name}`}
                              value={newSetDraft.reps}
                              onChange={(e) =>
                                setNewSetDraft((prev) => ({ ...prev, reps: e.target.value }))
                              }
                              className="input-field py-1 px-2 text-xs w-16"
                              placeholder="reps"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              step="0.1"
                              aria-label={`New set weight for ${exercise.name}`}
                              value={newSetDraft.weight}
                              onChange={(e) =>
                                setNewSetDraft((prev) => ({ ...prev, weight: e.target.value }))
                              }
                              className="input-field py-1 px-2 text-xs w-20"
                              placeholder={exercise.defaultUnit || 'kg'}
                            />
                          </td>
                        </>
                      )}
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          aria-label={`New set rest in seconds for ${exercise.name}`}
                          value={newSetDraft.restSeconds}
                          onChange={(e) =>
                            setNewSetDraft((prev) => ({ ...prev, restSeconds: e.target.value }))
                          }
                          className="input-field py-1 px-2 text-xs w-16"
                          placeholder="secs"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="text"
                          aria-label={`New set intensity for ${exercise.name}`}
                          value={newSetDraft.intensity}
                          onChange={(e) =>
                            setNewSetDraft((prev) => ({ ...prev, intensity: e.target.value }))
                          }
                          className="input-field py-1 px-2 text-xs w-20"
                          placeholder="RPE"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="text"
                          aria-label={`New set notes for ${exercise.name}`}
                          value={newSetDraft.notes}
                          onChange={(e) =>
                            setNewSetDraft((prev) => ({ ...prev, notes: e.target.value }))
                          }
                          className="input-field py-1 px-2 text-xs w-full min-w-[110px]"
                          placeholder="Notes"
                        />
                      </td>
                      <td className="py-1.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveNewSet(exercise)}
                            aria-label={`Save new set for ${exercise.name}`}
                            className="btn btn-primary min-h-[28px] py-1.5 px-2.5 text-[11px]"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => {
                              pendingFocusKeyRef.current = `add-set:${exercise.id}`
                              setAddingSetForExerciseId(null)
                            }}
                            aria-label={`Cancel adding set to ${exercise.name}`}
                            className="btn btn-secondary min-h-[28px] py-1.5 px-2.5 text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {addingSetForExerciseId !== exercise.id && (
              <div className="pt-1">
                <button
                  ref={(el) => {
                    triggerButtonRefs.current[`add-set:${exercise.id}`] = el
                  }}
                  type="button"
                  disabled={saving}
                  onClick={() => startAddSet(exercise)}
                  aria-label={`Add set to ${exercise.name}`}
                  className="btn btn-secondary min-h-[28px] py-1.5 px-3 text-[11px] flex items-center gap-1"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-xs">
                    add
                  </span>
                  <span>Add Set</span>
                </button>
              </div>
            )}
          </div>
        )
      })}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete?.type === 'exercise' ? 'Delete Exercise' : 'Delete Set'}
        description={
          pendingDelete?.type === 'exercise'
            ? `Are you sure you want to delete "${pendingDelete.exercise.name}" and its ${pendingDelete.exercise.sets.length} set${pendingDelete.exercise.sets.length === 1 ? '' : 's'} from this workout?`
            : pendingDelete?.type === 'set'
              ? `Are you sure you want to delete Set #${pendingDelete.set.setNumber} from "${pendingDelete.exercise.name}"?`
              : ''
        }
        confirmLabel={pendingDelete?.type === 'exercise' ? 'Delete Exercise' : 'Delete Set'}
        loading={saving}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
