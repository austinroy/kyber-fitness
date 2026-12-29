import type { WorkoutSessionRecord } from '../types/domain'

export interface PersistWorkoutExercisePayload {
  exerciseId: string
  notes?: string
  orderIndex: number
  sets: Array<{
    setNumber: number
    reps?: number
    weight?: number
    durationSeconds?: number
    distance?: number
    restSeconds?: number
    intensity?: string
    notes?: string
  }>
}

export interface WorkoutExercisesManagerProps {
  session: WorkoutSessionRecord
  saving?: boolean
  headingLevel?: 'h2' | 'h3' | 'h4'
  onSaveExercises: (exercises: PersistWorkoutExercisePayload[]) => Promise<void>
}
