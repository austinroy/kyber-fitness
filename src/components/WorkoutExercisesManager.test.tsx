import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorkoutExercisesManager from './WorkoutExercisesManager'
import type { WorkoutSessionRecord } from '../types/domain'

const sampleSession: WorkoutSessionRecord = {
  id: 'ws_1',
  title: 'Leg Day',
  sessionDate: '2026-05-15',
  durationMinutes: 60,
  location: 'Home Gym',
  notes: 'Felt strong',
  recordedByName: 'Self',
  exercises: [
    {
      id: 'se_1',
      exerciseId: 'ex_squat',
      name: 'Barbell Back Squat',
      category: 'strength',
      defaultUnit: 'kg',
      notes: 'Belt on top set',
      orderIndex: 0,
      sets: [
        {
          id: 'set_1',
          setNumber: 1,
          reps: 5,
          weight: 100,
          durationSeconds: null,
          distance: null,
          restSeconds: 120,
          intensity: 'RPE 8',
          notes: 'Clean',
        },
        {
          id: 'set_2',
          setNumber: 2,
          reps: 5,
          weight: 105,
          durationSeconds: null,
          distance: null,
          restSeconds: 120,
          intensity: 'RPE 9',
          notes: '',
        },
      ],
    },
  ],
}

describe('WorkoutExercisesManager', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('edits and saves exercise notes inline', async () => {
    const onSaveExercises = vi.fn().mockResolvedValue(undefined)

    render(<WorkoutExercisesManager session={sampleSession} onSaveExercises={onSaveExercises} />)

    fireEvent.click(screen.getByRole('button', { name: 'Edit Barbell Back Squat' }))
    fireEvent.change(screen.getByLabelText('Exercise Notes'), {
      target: { value: 'Paused reps' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onSaveExercises).toHaveBeenCalledWith([
        expect.objectContaining({
          exerciseId: 'ex_squat',
          notes: 'Paused reps',
          orderIndex: 0,
        }),
      ])
    })
  })

  it('edits and saves a set inline', async () => {
    const onSaveExercises = vi.fn().mockResolvedValue(undefined)

    render(<WorkoutExercisesManager session={sampleSession} onSaveExercises={onSaveExercises} />)

    fireEvent.click(screen.getByRole('button', { name: 'Edit set 1 of Barbell Back Squat' }))
    fireEvent.change(screen.getByLabelText('Barbell Back Squat set 1 weight'), {
      target: { value: '110' },
    })
    fireEvent.change(screen.getByLabelText('Barbell Back Squat set 1 reps'), {
      target: { value: '6' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onSaveExercises).toHaveBeenCalledWith([
        expect.objectContaining({
          exerciseId: 'ex_squat',
          sets: [
            expect.objectContaining({ setNumber: 1, reps: 6, weight: 110 }),
            expect.objectContaining({ setNumber: 2, reps: 5, weight: 105 }),
          ],
        }),
      ])
    })
  })

  it('deletes a set after in-app confirmation modal', async () => {
    const onSaveExercises = vi.fn().mockResolvedValue(undefined)

    render(<WorkoutExercisesManager session={sampleSession} onSaveExercises={onSaveExercises} />)

    fireEvent.click(screen.getByRole('button', { name: 'Delete set 1 of Barbell Back Squat' }))
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Set' }))

    await waitFor(() => {
      expect(onSaveExercises).toHaveBeenCalledWith([
        expect.objectContaining({
          exerciseId: 'ex_squat',
          sets: [expect.objectContaining({ setNumber: 1, reps: 5, weight: 105 })],
        }),
      ])
    })
  })

  it('deletes an exercise after in-app confirmation modal', async () => {
    const onSaveExercises = vi.fn().mockResolvedValue(undefined)

    render(<WorkoutExercisesManager session={sampleSession} onSaveExercises={onSaveExercises} />)

    fireEvent.click(screen.getByRole('button', { name: 'Delete Barbell Back Squat' }))
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Delete Exercise' }))

    await waitFor(() => {
      expect(onSaveExercises).toHaveBeenCalledWith([])
    })
  })
})
