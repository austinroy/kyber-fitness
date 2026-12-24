import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useUser } from '@clerk/tanstack-start'
import { useEffect, useState } from 'react'
import { getCurrentUserProfile, onboardUser } from '../lib/actions'
import DatePicker from '../components/DatePicker'
import type { UserRole } from '../types/domain'
import type { OnboardingPayload } from '../types/profile-forms'

export const Route = createFileRoute('/onboarding')({
  ssr: false,
  component: OnboardingPage,
})

function OnboardingPage() {
  const { isLoaded, isSignedIn, user: clerkUser } = useUser()
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)

  // Form State
  const [role, setRole] = useState<UserRole>('individual')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')

  // Individual fields
  const [dob, setDob] = useState('')
  const [gender, setGender] = useState('')
  const [height, setHeight] = useState('')
  const [activity, setActivity] = useState('moderate')
  const [goal, setGoal] = useState('')
  const [notes, setNotes] = useState('')

  // Trainer fields
  const [businessName, setBusinessName] = useState('')
  const [bio, setBio] = useState('')
  const [specialization, setSpecialization] = useState('')
  const [experience, setExperience] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isLoaded) {
      if (!isSignedIn) {
        navigate({ to: '/sign-in' })
      } else {
        setName(clerkUser.fullName || clerkUser.username || '')
        setEmail(clerkUser.primaryEmailAddress?.emailAddress || '')

        // Check if already onboarded
        getCurrentUserProfile()
          .then((res) => {
            if (res && res.onboarded) {
              navigate({ to: '/dashboard' })
            } else {
              setChecking(false)
            }
          })
          .catch(() => {
            setChecking(false)
          })
      }
    }
  }, [isLoaded, isSignedIn])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const payload: OnboardingPayload = {
        role,
        name: name.trim() || 'Kyber Athlete',
        email: email.trim(),
        dateOfBirth: dob || undefined,
        gender: gender || undefined,
        height: height ? parseFloat(height) : undefined,
        activityLevel: activity,
        fitnessGoal: goal || undefined,
        notes: notes || undefined,
      }

      if (role === 'trainer') {
        payload.businessName = businessName || undefined
        payload.bio = bio || undefined
        payload.specialization = specialization || undefined
        payload.yearsExperience = experience ? parseInt(experience) : undefined
      }

      await onboardUser({ data: payload })
      navigate({ to: '/dashboard' })
    } catch (err: unknown) {
      console.error(err)
      setError(
        err instanceof Error ? err.message : 'Failed to complete onboarding. Please try again.',
      )
      setSubmitting(false)
    }
  }

  if (checking) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center min-h-[50vh]"
      >
        <div
          aria-hidden="true"
          className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--primary-container)]"
        ></div>
        <p className="body-md text-[var(--on-surface-variant)] mt-4">Setting up your account...</p>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <div className="chip mb-4">GET STARTED</div>
      <h1 className="headline-lg font-black text-slate-900 dark:text-white mb-2">
        COMPLETE YOUR PROFILE
      </h1>
      <p className="body-md text-[var(--on-surface-variant)] mb-8">
        Welcome to Kyber, {name}. Choose your role and enter a few details to get started.
      </p>

      {error && (
        <div
          role="alert"
          className="p-4 mb-6 rounded-md bg-red-950/40 border border-red-900 text-red-300 body-md"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Role Choice Card */}
        <div role="group" aria-label="Account role" className="card grid grid-cols-2 gap-4">
          <button
            type="button"
            aria-pressed={role === 'individual'}
            onClick={() => setRole('individual')}
            className={`p-4 rounded-md text-left flex flex-col gap-2 transition-all ${
              role === 'individual'
                ? 'bg-lime-500/10 dark:bg-white/[0.04] border border-[var(--primary-container)]'
                : 'bg-transparent border border-slate-200 dark:border-white/5 opacity-60 hover:opacity-100'
            }`}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[var(--primary-container)] text-3xl"
            >
              fitness_center
            </span>
            <span className="font-bold text-slate-900 dark:text-white text-base">
              Athlete / Individual
            </span>
            <span className="text-xs text-[var(--on-surface-variant)]">
              I want to log my personal workouts and track my health data.
            </span>
          </button>

          <button
            type="button"
            aria-pressed={role === 'trainer'}
            onClick={() => setRole('trainer')}
            className={`p-4 rounded-md text-left flex flex-col gap-2 transition-all ${
              role === 'trainer'
                ? 'bg-cyan-500/10 dark:bg-white/[0.04] border border-[var(--secondary-container)]'
                : 'bg-transparent border border-slate-200 dark:border-white/5 opacity-60 hover:opacity-100'
            }`}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[var(--secondary-container)] text-3xl"
            >
              sports
            </span>
            <span className="font-bold text-slate-900 dark:text-white text-base">
              Trainer / Coach
            </span>
            <span className="text-xs text-[var(--on-surface-variant)]">
              I want to manage client files, assign workouts, and track progress.
            </span>
          </button>
        </div>

        {/* Base Details Card */}
        <div className="card space-y-4">
          <h2 className="headline-md text-lg font-bold border-b border-slate-200 dark:border-white/5 pb-2">
            Basic Information
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="input-group">
              <label
                htmlFor="onboarding-name"
                className="label-md text-[var(--on-surface-variant)]"
              >
                Full Name
              </label>
              <input
                id="onboarding-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="input-field"
                placeholder="Enter full name"
              />
            </div>
            <div className="input-group">
              <label
                htmlFor="onboarding-email"
                className="label-md text-[var(--on-surface-variant)]"
              >
                Email Address
              </label>
              <input
                id="onboarding-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled
                className="input-field bg-slate-100 dark:bg-white/[0.02] text-slate-500 dark:text-white/50 cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Conditional Cards */}
        {role === 'individual' ? (
          <div className="card space-y-4">
            <h2 className="headline-md text-lg font-bold border-b border-slate-200 dark:border-white/5 pb-2 text-[var(--primary-container)]">
              About You
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="input-group">
                <label
                  htmlFor="onboarding-dob"
                  className="label-md text-[var(--on-surface-variant)]"
                >
                  Date of Birth
                </label>
                <DatePicker id="onboarding-dob" value={dob} onChange={setDob} />
              </div>
              <div className="input-group">
                <label
                  htmlFor="onboarding-gender"
                  className="label-md text-[var(--on-surface-variant)]"
                >
                  Gender
                </label>
                <select
                  id="onboarding-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="input-field bg-[var(--surface-container-lowest)] text-slate-900 dark:text-white"
                >
                  <option value="">Select Gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="non-binary">Non-Binary</option>
                  <option value="prefer-not">Prefer not to say</option>
                </select>
              </div>
              <div className="input-group">
                <label
                  htmlFor="onboarding-height"
                  className="label-md text-[var(--on-surface-variant)]"
                >
                  Height (cm)
                </label>
                <input
                  id="onboarding-height"
                  type="number"
                  step="0.1"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  placeholder="e.g. 178"
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="input-group">
                <label
                  htmlFor="onboarding-activity"
                  className="label-md text-[var(--on-surface-variant)]"
                >
                  Activity Level
                </label>
                <select
                  id="onboarding-activity"
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  className="input-field bg-[var(--surface-container-lowest)] text-slate-900 dark:text-white"
                >
                  <option value="sedentary">Sedentary (Little/no exercise)</option>
                  <option value="light">Lightly Active (1-3 days/week)</option>
                  <option value="moderate">Moderately Active (3-5 days/week)</option>
                  <option value="very-active">Very Active (6-7 days/week)</option>
                  <option value="extreme">Very intense training</option>
                </select>
              </div>
              <div className="input-group">
                <label
                  htmlFor="onboarding-goal"
                  className="label-md text-[var(--on-surface-variant)]"
                >
                  Fitness Goal
                </label>
                <input
                  id="onboarding-goal"
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g. Build strength, run a 5k"
                  className="input-field"
                />
              </div>
            </div>

            <div className="input-group">
              <label
                htmlFor="onboarding-notes"
                className="label-md text-[var(--on-surface-variant)]"
              >
                Health & Injury Notes
              </label>
              <textarea
                id="onboarding-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any past injuries, limitations, or notes for your coach..."
                className="input-field min-h-[80px]"
              />
            </div>
          </div>
        ) : (
          <div className="card space-y-4">
            <h2 className="headline-md text-lg font-bold border-b border-white/5 pb-2 text-[var(--secondary-container)]">
              Coaching Details
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="input-group">
                <label
                  htmlFor="onboarding-business"
                  className="label-md text-[var(--on-surface-variant)]"
                >
                  Business or Gym Name
                </label>
                <input
                  id="onboarding-business"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Peak Performance Gym"
                  className="input-field"
                />
              </div>
              <div className="input-group">
                <label
                  htmlFor="onboarding-experience"
                  className="label-md text-[var(--on-surface-variant)]"
                >
                  Years of Experience
                </label>
                <input
                  id="onboarding-experience"
                  type="number"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="e.g. 5"
                  className="input-field"
                />
              </div>
            </div>

            <div className="input-group">
              <label
                htmlFor="onboarding-specialization"
                className="label-md text-[var(--on-surface-variant)]"
              >
                Specialties
              </label>
              <input
                id="onboarding-specialization"
                type="text"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="e.g. Strength training, endurance, mobility"
                className="input-field"
              />
            </div>

            <div className="input-group">
              <label htmlFor="onboarding-bio" className="label-md text-[var(--on-surface-variant)]">
                Bio
              </label>
              <textarea
                id="onboarding-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Describe your coaching philosophy and background..."
                className="input-field min-h-[80px]"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className={`btn btn-primary text-xs w-full py-2.5 ${submitting ? 'btn-disabled' : ''}`}
        >
          {submitting ? 'Saving...' : 'Save & Continue'}
        </button>
      </form>
    </div>
  )
}
