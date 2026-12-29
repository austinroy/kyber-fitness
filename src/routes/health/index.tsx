import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useUser } from '@clerk/tanstack-start'
import { useEffect, useState } from 'react'
import ConfirmDialog from '../../components/ConfirmDialog'
import {
  getCurrentUserProfile,
  getHealthMetricsHistory,
  logHealthMetric,
  getTrainerClientsList,
  updateHealthMetric,
  deleteHealthMetric,
} from '../../lib/actions'
import type {
  HealthMetricRecord,
  MetricType,
  ProfileRecord,
  TrainerClientRecord,
  UserRecord,
} from '../../types/domain'

export const Route = createFileRoute('/health/')({
  ssr: false,
  component: HealthDashboardPage,
})

function HealthDashboardPage() {
  const { isLoaded, isSignedIn } = useUser()
  const navigate = useNavigate()

  // App & Session states
  const [profileLoading, setProfileLoading] = useState(true)
  const [dbUser, setDbUser] = useState<UserRecord | null>(null)
  const [, setProfile] = useState<ProfileRecord | null>(null)
  const [clientsList, setClientsList] = useState<TrainerClientRecord[]>([])

  // Dashboard selections
  const [selectedClientId, setSelectedClientId] = useState('')
  const [activeMetric, setActiveMetric] = useState<MetricType>('weight')
  const [metricsHistory, setMetricsHistory] = useState<HealthMetricRecord[]>([])

  // Logger Form States
  const [logValue, setLogValue] = useState('')
  const [logUnit, setLogUnit] = useState('kg')
  const [logNotes, setLogNotes] = useState('')
  const [logForClientId, setLogForClientId] = useState('')
  const [logging, setLogging] = useState(false)
  const [editingMetricId, setEditingMetricId] = useState('')
  const [editValue, setEditValue] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [pendingDeleteMetric, setPendingDeleteMetric] = useState<HealthMetricRecord | null>(null)

  // Load and sync dashboard details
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
                setDbUser(res.user)
                setProfile(res.profile)

                // If trainer, fetch clients
                if (res.user.role === 'trainer') {
                  getTrainerClientsList()
                    .then((clients) => {
                      const active = clients?.filter((c) => c.status === 'active') || []
                      setClientsList(active)
                    })
                    .catch(() => {})
                }
              }
            } else {
              navigate({ to: '/onboarding' })
            }
          })
          .catch(() => {})
      }
    }
  }, [isLoaded, isSignedIn])

  // Fetch metrics whenever selected client or active metric changes
  useEffect(() => {
    if (isSignedIn) {
      setProfileLoading(true)
      getHealthMetricsHistory({
        data: {
          clientId: selectedClientId || undefined,
          metricType: activeMetric,
        },
      })
        .then((data) => {
          setMetricsHistory(data || [])
          setProfileLoading(false)
        })
        .catch((err) => {
          console.error(err)
          setProfileLoading(false)
        })
    }
  }, [isSignedIn, selectedClientId, activeMetric])

  // Dynamic Unit synchronization for the form
  useEffect(() => {
    if (activeMetric === 'weight') {
      setLogUnit('kg')
    } else if (activeMetric === 'body_fat') {
      setLogUnit('%')
    } else if (activeMetric === 'resting_hr') {
      setLogUnit('bpm')
    }
  }, [activeMetric])

  const handleMetricSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!logValue) return

    setLogging(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      const res = await logHealthMetric({
        data: {
          metricType: activeMetric,
          value: parseFloat(logValue),
          unit: logUnit,
          notes: logNotes || undefined,
          clientId: dbUser?.role === 'trainer' ? logForClientId || undefined : undefined,
        },
      })

      if (res && res.success) {
        setSuccessMsg('Entry saved.')
        setLogValue('')
        setLogNotes('')

        // Refresh metrics history
        const refreshed = await getHealthMetricsHistory({
          data: {
            clientId: selectedClientId || undefined,
            metricType: activeMetric,
          },
        })
        setMetricsHistory(refreshed || [])

        setTimeout(() => setSuccessMsg(''), 4000)
      }
    } catch (err: unknown) {
      console.error(err)
      setErrorMsg(
        err instanceof Error ? err.message : "Couldn't save this entry. Please try again.",
      )
    } finally {
      setLogging(false)
    }
  }

  const refreshMetrics = async () => {
    const refreshed = await getHealthMetricsHistory({
      data: {
        clientId: selectedClientId || undefined,
        metricType: activeMetric,
      },
    })
    setMetricsHistory(refreshed || [])
  }

  const startMetricEdit = (metric: HealthMetricRecord) => {
    setEditingMetricId(metric.id)
    setEditValue(String(metric.value))
    setEditNotes(metric.notes || '')
    setErrorMsg('')
    setSuccessMsg('')
  }

  const handleMetricUpdate = async (metric: HealthMetricRecord) => {
    if (!editValue) return

    setLogging(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      await updateHealthMetric({
        data: {
          metricId: metric.id,
          metricType: activeMetric,
          value: Number(editValue),
          unit: metric.unit,
          notes: editNotes || undefined,
          clientId: selectedClientId || undefined,
        },
      })
      await refreshMetrics()
      setEditingMetricId('')
      setSuccessMsg('Entry updated.')
      setTimeout(() => setSuccessMsg(''), 3000)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Couldn't update this entry.")
    } finally {
      setLogging(false)
    }
  }

  const handleConfirmMetricDelete = async () => {
    if (!pendingDeleteMetric) return

    setLogging(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      await deleteHealthMetric({
        data: {
          metricId: pendingDeleteMetric.id,
          clientId: selectedClientId || undefined,
        },
      })
      await refreshMetrics()
      setSuccessMsg('Entry deleted.')
      setTimeout(() => setSuccessMsg(''), 3000)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Couldn't delete this entry.")
    } finally {
      setPendingDeleteMetric(null)
      setLogging(false)
    }
  }

  if (!isLoaded || (profileLoading && metricsHistory.length === 0)) {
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
        <p className="body-md text-[var(--on-surface-variant)] mt-4">Loading your health data…</p>
      </div>
    )
  }

  const isTrainer = dbUser?.role === 'trainer'

  // Metric info helpers
  const getMetricLabel = (type: string) => {
    switch (type) {
      case 'weight':
        return 'Body Weight'
      case 'body_fat':
        return 'Body Fat Percentage'
      case 'resting_hr':
        return 'Resting Heart Rate'
      default:
        return 'Metrics'
    }
  }

  const getMetricUnit = (type: string) => {
    switch (type) {
      case 'weight':
        return 'kg'
      case 'body_fat':
        return '%'
      case 'resting_hr':
        return 'bpm'
      default:
        return ''
    }
  }

  // --- SVG Dynamic Trend Curve Generator ---
  const generateTrendChart = () => {
    if (metricsHistory.length < 2) {
      return (
        <div className="flex flex-col items-center justify-center h-[240px] border border-[var(--glass-line-strong)] bg-[var(--surface-container-low)] rounded-[var(--rounded-md)] text-center p-6 shadow-sm">
          <span className="material-symbols-outlined text-[var(--secondary-container)] text-5xl mb-2 opacity-80">
            insights
          </span>
          <h4 className="headline-md font-bold text-[var(--on-surface)] text-sm">
            Not enough data yet
          </h4>
          <p className="body-md text-[var(--on-surface-variant)] text-xs mt-1 max-w-xs">
            Log at least two entries to see your trend over time.
          </p>
        </div>
      )
    }

    // Chronological order for drawing left-to-right
    const chronologicalData = [...metricsHistory]
      .map((m) => ({
        id: m.id,
        value: Number(m.value),
        date: m.recordedAt.split('T')[0],
      }))
      .reverse()

    const values = chronologicalData.map((d) => d.value)
    const maxVal = Math.max(...values)
    const minVal = Math.min(...values)
    const valRange = maxVal - minVal

    // SVG parameters
    const svgWidth = 600
    const svgHeight = 240
    const paddingX = 40
    const paddingY = 30

    // Prevent divide by zero if values are identical
    const rangeDivisor = valRange === 0 ? 1 : valRange

    const points = chronologicalData.map((d, index) => {
      const x = paddingX + (index * (svgWidth - paddingX * 2)) / (chronologicalData.length - 1)
      const relativeVal = (d.value - minVal) / rangeDivisor
      const y = svgHeight - paddingY - relativeVal * (svgHeight - paddingY * 2)
      return { x, y, value: d.value, date: d.date }
    })

    // Construct line path
    const linePath = points.reduce((path, p, i) => {
      return i === 0 ? `M ${p.x} ${p.y}` : `${path} L ${p.x} ${p.y}`
    }, '')

    // Construct area gradient path under the curve
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x} ${svgHeight - paddingY} L ${points[0].x} ${svgHeight - paddingY} Z`
        : ''

    const isWeight = activeMetric === 'weight'
    const themeHex = isWeight ? 'var(--chart-volt)' : 'var(--chart-cyan)'

    return (
      <div className="card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="headline-md text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[var(--secondary-container)]"
              >
                trending_up
              </span>
              Progress Over Time
            </h2>
            <p className="body-md text-[var(--on-surface-variant)] text-xs mt-0.5">
              From {chronologicalData[0].date} to{' '}
              {chronologicalData[chronologicalData.length - 1].date}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-800 dark:text-white font-semibold">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: 'var(--chart-volt)' }}
              ></span>
              Peak: {maxVal.toFixed(1)} {getMetricUnit(activeMetric)}
            </span>
            <span className="flex items-center gap-1.5 text-slate-800 dark:text-white font-semibold">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: 'var(--chart-cyan)' }}
              ></span>
              Low: {minVal.toFixed(1)} {getMetricUnit(activeMetric)}
            </span>
          </div>
        </div>

        <div className="relative overflow-x-auto">
          <svg
            role="img"
            aria-label={`${getMetricLabel(activeMetric)} trend from ${chronologicalData[0].date} to ${chronologicalData[chronologicalData.length - 1].date}. Peak ${maxVal.toFixed(1)} ${getMetricUnit(activeMetric)}, low ${minVal.toFixed(1)} ${getMetricUnit(activeMetric)}.`}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full min-w-[500px] h-auto overflow-visible select-none"
          >
            <defs>
              <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={themeHex} stopOpacity="0.22" />
                <stop offset="100%" stopColor={themeHex} stopOpacity="0.00" />
              </linearGradient>
            </defs>

            {/* Grid horizontal lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((r, i) => {
              const y = paddingY + r * (svgHeight - paddingY * 2)
              const val = maxVal - r * valRange
              return (
                <g key={i}>
                  <line
                    x1={paddingX}
                    y1={y}
                    x2={svgWidth - paddingX}
                    y2={y}
                    stroke="var(--chart-grid)"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={paddingX - 10}
                    y={y + 4}
                    fill="var(--chart-text)"
                    fontSize="9"
                    textAnchor="end"
                  >
                    {val.toFixed(0)}
                  </text>
                </g>
              )
            })}

            {/* Gradient underlay */}
            <path d={areaPath} fill="url(#chartGrad)" />

            {/* Glowing trendline */}
            <path
              d={linePath}
              fill="none"
              stroke={themeHex}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="drop-shadow-sm dark:drop-shadow-[0_0_8px_rgba(0,240,255,0.35)]"
            />

            {/* Glowing points */}
            {points.map((p, i) => (
              <g key={i} className="group cursor-pointer">
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="7"
                  fill="var(--chart-dot-bg)"
                  stroke={themeHex}
                  strokeWidth="2"
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="3"
                  fill={themeHex}
                  className="transition-transform group-hover:scale-150 duration-200"
                />

                {/* Micro tooltip */}
                <g className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                  <rect
                    x={p.x - 45}
                    y={p.y - 36}
                    width="90"
                    height="24"
                    rx="6"
                    fill="var(--chart-tooltip-bg)"
                    stroke="var(--chart-tooltip-border)"
                    strokeWidth="1"
                    className="shadow-md"
                  />
                  <text
                    x={p.x}
                    y={p.y - 20}
                    fill="var(--chart-tooltip-text)"
                    fontSize="9"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {p.value.toFixed(1)} {getMetricUnit(activeMetric)}
                  </text>
                </g>
              </g>
            ))}
          </svg>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8 py-2">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/5 pb-6">
        <div>
          <div className="chip chip-cyan mb-2">HEALTH & VITALS</div>
          <h1 className="display-lg text-3xl font-black m-0 text-slate-900 dark:text-white">
            HEALTH METRICS
          </h1>
          <p className="body-md text-[var(--on-surface-variant)] m-0">
            Track your body weight, body fat, and resting heart rate over time.
          </p>
        </div>

        {/* Dynamic selectors for Trainer client review */}
        {isTrainer && (
          <div className="input-group min-w-[200px]">
            <label
              htmlFor="health-viewing-client"
              className="label-md text-xs text-[var(--on-surface-variant)]"
            >
              Viewing stats for
            </label>
            <select
              id="health-viewing-client"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="input-field bg-[var(--surface-container-lowest)] text-slate-900 dark:text-white text-xs w-full py-2"
            >
              <option value="">Myself</option>
              {clientsList.map((c) => (
                <option key={c.client.id} value={c.client.id}>
                  {c.client.name} (Client)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Tabs configuration */}
      <div
        role="tablist"
        aria-label="Health metric categories"
        className="flex border-b border-[var(--line)] gap-2 overflow-x-auto pb-px"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMetric === 'weight'}
          onClick={() => setActiveMetric('weight')}
          className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 transition-all whitespace-nowrap rounded-t-md ${
            activeMetric === 'weight'
              ? 'border-lime-700 dark:border-[#D4FF00] text-lime-800 dark:text-[#D4FF00] bg-lime-500/10 dark:bg-[#D4FF00]/10'
              : 'border-transparent text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] hover:bg-[var(--link-bg-hover)]'
          }`}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-sm">
            scale
          </span>
          Body Weight
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeMetric === 'body_fat'}
          onClick={() => setActiveMetric('body_fat')}
          className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 transition-all whitespace-nowrap rounded-t-md ${
            activeMetric === 'body_fat'
              ? 'border-cyan-600 dark:border-[#00F0FF] text-cyan-800 dark:text-[#00F0FF] bg-cyan-500/10 dark:bg-[#00F0FF]/10'
              : 'border-transparent text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] hover:bg-[var(--link-bg-hover)]'
          }`}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-sm">
            percent
          </span>
          Body Fat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeMetric === 'resting_hr'}
          onClick={() => setActiveMetric('resting_hr')}
          className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 transition-all whitespace-nowrap rounded-t-md ${
            activeMetric === 'resting_hr'
              ? 'border-cyan-600 dark:border-[#00F0FF] text-cyan-800 dark:text-[#00F0FF] bg-cyan-500/10 dark:bg-[#00F0FF]/10'
              : 'border-transparent text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] hover:bg-[var(--link-bg-hover)]'
          }`}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-sm">
            favorite
          </span>
          Resting HR
        </button>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left column: Trend SVG & Log List */}
        <div className="lg:col-span-2 space-y-6">
          {/* Trend Line Render */}
          {generateTrendChart()}

          {/* Metrics History Log List */}
          <div className="card space-y-4">
            <h3 className="headline-md text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-lime-700 dark:text-[#D4FF00]">
                receipt_long
              </span>
              History
            </h3>

            {metricsHistory.length === 0 ? (
              <div className="text-center py-12 text-[var(--on-surface-variant)]">
                <span className="material-symbols-outlined text-4xl opacity-20 mb-2">database</span>
                <p className="body-md text-xs">
                  No records tracked under {getMetricLabel(activeMetric)} yet.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/5 text-[var(--on-surface-variant)]">
                      <th className="py-2.5">Date</th>
                      <th className="py-2.5">Value</th>
                      <th className="py-2.5">Logged by</th>
                      <th className="py-2.5">Notes</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metricsHistory.map((m) => (
                      <tr
                        key={m.id}
                        className="border-b border-slate-100 dark:border-white/[0.02] hover:bg-slate-50 dark:hover:bg-white/[0.01]"
                      >
                        <td className="py-3 font-semibold text-slate-900 dark:text-white">
                          {new Date(m.recordedAt).toLocaleString(undefined, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </td>
                        <td className="py-3 text-slate-900 dark:text-white font-bold text-sm">
                          {editingMetricId === m.id ? (
                            <input
                              type="number"
                              step="0.01"
                              aria-label={`Edit ${getMetricLabel(activeMetric)} value`}
                              value={editValue}
                              onChange={(event) => setEditValue(event.target.value)}
                              className="input-field w-28 py-1 text-xs"
                            />
                          ) : (
                            <>
                              {Number(m.value).toFixed(1)}{' '}
                              <span className="text-[10px] text-[var(--on-surface-variant)] font-normal">
                                {m.unit}
                              </span>
                            </>
                          )}
                        </td>
                        <td className="py-3 text-[var(--on-surface-variant)]">
                          {m.recordedByUserId === m.userId ? 'You' : 'Coach'}
                        </td>
                        <td className="py-3 text-[var(--on-surface-variant)] max-w-[240px]">
                          {editingMetricId === m.id ? (
                            <input
                              aria-label="Edit entry notes"
                              value={editNotes}
                              onChange={(event) => setEditNotes(event.target.value)}
                              className="input-field w-full py-1 text-xs"
                            />
                          ) : (
                            <span className="truncate block" title={m.notes || ''}>
                              {m.notes || '--'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {editingMetricId === m.id ? (
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                className="btn btn-primary py-1 px-2 text-[10px]"
                                disabled={logging}
                                onClick={() => handleMetricUpdate(m)}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary py-1 px-2 text-[10px]"
                                onClick={() => setEditingMetricId('')}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                className="btn btn-secondary py-1 px-2 text-[10px]"
                                onClick={() => startMetricEdit(m)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger py-1 px-2 text-[10px]"
                                disabled={logging}
                                aria-label={`Delete ${getMetricLabel(activeMetric).toLowerCase()} entry ${Number(m.value).toFixed(1)} ${m.unit}`}
                                onClick={() => setPendingDeleteMetric(m)}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right column: Log Sync Input Form */}
        <div className="lg:col-span-1 space-y-6">
          <div className="card space-y-4">
            <h2 className="headline-md text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-lime-700 dark:text-[#D4FF00]"
              >
                add_box
              </span>
              Log Entry
            </h2>
            <p className="body-md text-[var(--on-surface-variant)] text-xs">
              Add a new measurement to keep your progress chart up to date.
            </p>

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

            <form onSubmit={handleMetricSubmit} className="space-y-4">
              {/* Trainer Designated logging target client selection */}
              {isTrainer && (
                <div className="input-group">
                  <label
                    htmlFor="health-log-client"
                    className="label-md text-xs text-[var(--on-surface-variant)]"
                  >
                    Log for
                  </label>
                  <select
                    id="health-log-client"
                    value={logForClientId}
                    onChange={(e) => setLogForClientId(e.target.value)}
                    className="input-field w-full py-2"
                  >
                    <option value="">Myself</option>
                    {clientsList.map((c) => (
                      <option key={c.client.id} value={c.client.id}>
                        {c.client.name} (Client)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="input-group">
                <label
                  htmlFor="health-metric-value"
                  className="label-md text-xs text-[var(--on-surface-variant)]"
                >
                  {getMetricLabel(activeMetric)} ({getMetricUnit(activeMetric)})
                </label>
                <div className="relative">
                  <input
                    id="health-metric-value"
                    type="number"
                    step="0.01"
                    required
                    value={logValue}
                    onChange={(e) => setLogValue(e.target.value)}
                    placeholder={`e.g. ${activeMetric === 'resting_hr' ? '60' : activeMetric === 'body_fat' ? '12.5' : '75.0'}`}
                    className="input-field w-full pr-12"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--on-surface-variant)] text-xs font-bold font-sans"
                  >
                    {getMetricUnit(activeMetric)}
                  </div>
                </div>
              </div>

              <div className="input-group">
                <label
                  htmlFor="health-metric-notes"
                  className="label-md text-xs text-[var(--on-surface-variant)]"
                >
                  Notes
                </label>
                <textarea
                  id="health-metric-notes"
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  placeholder="e.g. Morning weigh-in, fasted"
                  className="input-field min-h-[80px]"
                />
              </div>

              <button
                type="submit"
                disabled={logging}
                className={`btn btn-primary w-full py-2.5 text-xs ${logging ? 'btn-disabled' : ''}`}
              >
                {logging ? 'Saving...' : 'Save Entry'}
              </button>
            </form>
          </div>

          {/* Metric Core Technical Advice Info Box */}
          <div className="card border-slate-200 dark:border-white/5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-lime-700 dark:text-[#D4FF00]">
                info
              </span>
              <h4 className="headline-md font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider m-0">
                Tracking Tips
              </h4>
            </div>
            <p className="body-md text-[var(--on-surface-variant)] text-xs leading-relaxed">
              For the most reliable trends, log your metrics around the same time each day (like
              first thing in the morning). Your coach can also view or log entries on your behalf if
              permitted.
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteMetric)}
        title="Delete Health Entry"
        description={
          pendingDeleteMetric
            ? `Delete this ${getMetricLabel(activeMetric).toLowerCase()} entry (${Number(pendingDeleteMetric.value).toFixed(1)} ${pendingDeleteMetric.unit})? This can’t be undone.`
            : ''
        }
        confirmLabel="Delete Entry"
        loading={logging}
        onConfirm={handleConfirmMetricDelete}
        onCancel={() => setPendingDeleteMetric(null)}
      />
    </div>
  )
}
