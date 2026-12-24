import { HeadContent, Scripts, Outlet, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { ClerkProvider, SignedIn, UserButton, useUser } from '@clerk/tanstack-start'
import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { getCurrentUserProfile, getReceivedNotificationCount } from '../lib/actions'
import type { UserRecord } from '../types/domain'
import ThemeToggle from '../components/ThemeToggle'
import Header from '../components/Header'
import MobileBottomDock from '../components/MobileBottomDock'
import { createPostAuthRedirectUrl } from '../lib/auth-redirects'
import appCss from '../styles.css?url'

// Fetch the Clerk publishable key
const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || 'pk_test_placeholder'
const signInUrl = import.meta.env.VITE_CLERK_SIGN_IN_URL || '/sign-in'
const signUpUrl = import.meta.env.VITE_CLERK_SIGN_UP_URL || '/sign-up'
const signInFinalRedirectUrl = import.meta.env.VITE_CLERK_SIGN_IN_FORCE_REDIRECT_URL || '/dashboard'
const signUpFinalRedirectUrl =
  import.meta.env.VITE_CLERK_SIGN_UP_FORCE_REDIRECT_URL || '/onboarding'
const signInRedirectUrl = createPostAuthRedirectUrl(signInUrl, signInFinalRedirectUrl)
const signUpRedirectUrl = createPostAuthRedirectUrl(signUpUrl, signUpFinalRedirectUrl)
const NAV_CACHE_STORAGE_KEY = 'kyber_nav_auth_cache'

type NavAuthState = {
  clerkUserId: string
  dbUser: UserRecord | null
  receivedNotifications: number
}

function readPersistedNavAuthState(): NavAuthState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(NAV_CACHE_STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as NavAuthState
  } catch {
    return null
  }
}

function writePersistedNavAuthState(state: NavAuthState | null) {
  if (typeof window === 'undefined') return
  try {
    if (!state) {
      window.localStorage.removeItem(NAV_CACHE_STORAGE_KEY)
    } else {
      window.localStorage.setItem(NAV_CACHE_STORAGE_KEY, JSON.stringify(state))
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
}

let cachedNavAuthState: NavAuthState | null = readPersistedNavAuthState()
const themeBootScript = `
(() => {
  try {
    const mode = window.localStorage.getItem('theme') || 'auto'
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const resolved = mode === 'auto' ? (prefersDark ? 'dark' : 'light') : mode
    document.documentElement.classList.remove('light', 'dark')
    document.documentElement.classList.add(resolved)
    if (mode === 'auto') {
      document.documentElement.removeAttribute('data-theme')
    } else {
      document.documentElement.setAttribute('data-theme', mode)
    }
    document.documentElement.style.colorScheme = resolved
  } catch {
    document.documentElement.classList.add('dark')
    document.documentElement.style.colorScheme = 'dark'
  }
})()
`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: 'Kyber Fitness — Workout & Health Tracker' },
      {
        name: 'description',
        content: 'Track workouts, health data, and manage client-trainer relationships.',
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700;800&family=Geist+Mono:wght@400;500;600;700&family=Lexend:wght@400;600;700;800;900&display=swap',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0',
      },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFoundComponent,
})

function NotFoundComponent() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4 max-w-md mx-auto relative">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-[var(--primary-container)]/5 rounded-full filter blur-[80px] pointer-events-none"></div>

      <span
        aria-hidden="true"
        className="material-symbols-outlined text-[var(--primary-container)] text-6xl mb-6 animate-bounce"
      >
        explore_off
      </span>

      <h1 className="headline-lg font-black tracking-tight text-slate-900 dark:text-white mb-2">
        PAGE NOT FOUND
      </h1>
      <p className="body-md text-[var(--on-surface-variant)] mb-8">
        We couldn't find the page you're looking for. Let's head back home.
      </p>

      <Link
        to="/"
        className="btn btn-primary text-xs px-5 py-2.5 flex items-center justify-center gap-2"
      >
        <span aria-hidden="true" className="material-symbols-outlined text-sm">
          home
        </span>
        <span>Back to Home</span>
      </Link>
    </div>
  )
}

function RootDocument() {
  const isClerkConfigured = publishableKey && publishableKey !== 'pk_test_placeholder'

  if (!isClerkConfigured) {
    return (
      <html lang="en" suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
          <HeadContent />
        </head>
        <body
          className="font-sans antialiased selection:bg-[rgba(195,244,0,0.2)] selection:text-[var(--on-surface)]"
          suppressHydrationWarning
        >
          <div className="flex flex-col items-center justify-center min-h-screen text-center px-4 max-w-lg mx-auto relative">
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-[var(--primary-container)]/5 rounded-full filter blur-[80px] pointer-events-none"></div>

            <div className="chip mb-6 flex items-center gap-1.5 bg-amber-950/40 border border-amber-900/30 text-amber-400">
              <span className="material-symbols-outlined text-sm">info</span>
              <span>Setup Required</span>
            </div>

            <h1 className="headline-lg font-black tracking-tight text-slate-900 dark:text-white mb-4">
              AUTHENTICATION KEY MISSING
            </h1>
            <p className="body-md text-[var(--on-surface-variant)] mb-8">
              Kyber Fitness needs a valid Clerk Publishable Key to sign you in. Please set{' '}
              <strong>VITE_CLERK_PUBLISHABLE_KEY</strong> in your environment variables.
            </p>
          </div>
          <Scripts />
        </body>
      </html>
    )
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      signInUrl={signInUrl}
      signUpUrl={signUpUrl}
      signInForceRedirectUrl={signInRedirectUrl}
      signUpForceRedirectUrl={signUpRedirectUrl}
      signInFallbackRedirectUrl={signInRedirectUrl}
      signUpFallbackRedirectUrl={signUpRedirectUrl}
    >
      <html lang="en" suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
          <HeadContent />
        </head>
        <body
          className="font-sans antialiased selection:bg-[rgba(195,244,0,0.2)] selection:text-[var(--on-surface)]"
          suppressHydrationWarning
        >
          <AppLayout />
          <TanStackDevtools
            config={{ position: 'bottom-right' }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
          <Scripts />
        </body>
      </html>
    </ClerkProvider>
  )
}

function AppLayout() {
  const { isLoaded, isSignedIn, user } = useUser()
  const clerkUserId = user?.id
  const [dbUser, setDbUser] = useState<UserRecord | null>(() => {
    return cachedNavAuthState?.dbUser || null
  })
  const [loading, setLoading] = useState(() => !cachedNavAuthState)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [receivedNotifications, setReceivedNotifications] = useState(() => {
    return cachedNavAuthState?.receivedNotifications || 0
  })
  const [navLayout, setNavLayout] = useState<'floating' | 'full-bleed' | 'sidebar'>(() => {
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem('kyber_header_layout')
      if (stored === 'full-bleed' || stored === 'floating' || stored === 'sidebar') return stored
    }
    return 'floating'
  })

  useEffect(() => {
    const handler = () => {
      const stored = window.localStorage.getItem('kyber_header_layout')
      if (stored === 'full-bleed' || stored === 'floating' || stored === 'sidebar') {
        setNavLayout(stored)
      }
    }
    window.addEventListener('storage', handler)
    window.addEventListener('kyber_header_layout_change', handler)
    return () => {
      window.removeEventListener('storage', handler)
      window.removeEventListener('kyber_header_layout_change', handler)
    }
  }, [])

  // Check onboarding / db user status
  useEffect(() => {
    if (!isLoaded) return

    if (!isSignedIn || !clerkUserId) {
      cachedNavAuthState = null
      writePersistedNavAuthState(null)
      setDbUser(null)
      setReceivedNotifications(0)
      setLoading(false)
      return
    }

    let cancelled = false

    if (cachedNavAuthState?.clerkUserId === clerkUserId && cachedNavAuthState.dbUser) {
      setDbUser(cachedNavAuthState.dbUser)
      setReceivedNotifications(cachedNavAuthState.receivedNotifications)
      setLoading(false)
    } else {
      setDbUser(null)
      setReceivedNotifications(0)
      setLoading(true)
    }

    getCurrentUserProfile()
      .then(async (res) => {
        if (cancelled) return

        if (res && res.authenticated) {
          const nextDbUser = res.user || null
          let nextReceivedNotifications = 0

          if (nextDbUser) {
            try {
              nextReceivedNotifications = (await getReceivedNotificationCount()) || 0
            } catch {
              nextReceivedNotifications = 0
            }
          }

          cachedNavAuthState = {
            clerkUserId,
            dbUser: nextDbUser,
            receivedNotifications: nextReceivedNotifications,
          }
          writePersistedNavAuthState(cachedNavAuthState)
          setDbUser(nextDbUser)
          setReceivedNotifications(nextReceivedNotifications)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [isLoaded, isSignedIn, clerkUserId])

  useEffect(() => {
    if (mobileNavOpen) {
      document.body.style.overflow = 'hidden'
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setMobileNavOpen(false)
      }
      window.addEventListener('keydown', handleKeyDown)
      return () => {
        document.body.style.overflow = ''
        window.removeEventListener('keydown', handleKeyDown)
      }
    } else {
      document.body.style.overflow = ''
    }

    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileNavOpen])

  return (
    <div className="app-layout">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Sidebar - Visible only when signed in AND user preferred classic sidebar layout */}
      <SignedIn>
        {navLayout === 'sidebar' && (
          <>
            <header className="mobile-nav-header">
              <button
                type="button"
                className="mobile-menu-button"
                aria-label="Open navigation menu"
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen(true)}
              >
                <span aria-hidden="true" className="material-symbols-outlined">
                  menu
                </span>
              </button>

              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[var(--primary-container)] text-2xl"
                >
                  bolt
                </span>
                <span className="headline-md text-lg font-extrabold tracking-tight m-0 text-[var(--on-surface)]">
                  KYBER
                </span>
              </div>

              <ThemeToggle />
            </header>

            <div
              className={`mobile-nav-backdrop ${mobileNavOpen ? 'open' : ''}`}
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />

            <aside
              aria-label="Mobile Sidebar Navigation"
              aria-hidden={!mobileNavOpen}
              inert={!mobileNavOpen}
              className={`mobile-nav-drawer ${mobileNavOpen ? 'open' : ''}`}
            >
              <div className="sidebar-header">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[var(--primary-container)] text-3xl"
                >
                  bolt
                </span>
                <div>
                  <span className="headline-md block font-extrabold tracking-tight m-0 text-[var(--on-surface)] leading-none">
                    KYBER
                  </span>
                  <p className="label-md text-[var(--on-surface-variant)] text-[10px] m-0 tracking-wider">
                    FITNESS & COACHING
                  </p>
                </div>
                <button
                  type="button"
                  className="mobile-menu-button ml-auto"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span aria-hidden="true" className="material-symbols-outlined">
                    close
                  </span>
                </button>
              </div>

              <nav aria-label="Mobile sidebar links" className="sidebar-nav mobile-drawer-nav">
                <NavLinks
                  dbUser={dbUser}
                  receivedNotifications={receivedNotifications}
                  loading={loading}
                  onNavigate={() => setMobileNavOpen(false)}
                />
              </nav>

              <SidebarFooter dbUser={dbUser} />
            </aside>

            <aside aria-label="Desktop Sidebar" className="sidebar">
              <div className="sidebar-header">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[var(--primary-container)] text-3xl"
                >
                  bolt
                </span>
                <div>
                  <span className="headline-md block font-extrabold tracking-tight m-0 text-[var(--on-surface)] leading-none">
                    KYBER
                  </span>
                  <p className="label-md text-[var(--on-surface-variant)] text-[10px] m-0 tracking-wider">
                    FITNESS & COACHING
                  </p>
                </div>
              </div>

              <nav aria-label="Primary sidebar navigation" className="sidebar-nav">
                <NavLinks
                  dbUser={dbUser}
                  receivedNotifications={receivedNotifications}
                  loading={loading}
                />
              </nav>

              {/* Sidebar Footer with Clerk User Button */}
              <SidebarFooter dbUser={dbUser} />
            </aside>
          </>
        )}
      </SignedIn>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Render top navigation header outside <main> when in floating or full-bleed layout */}
        {(navLayout !== 'sidebar' || !isSignedIn) && (
          <Header
            dbUser={dbUser}
            receivedNotifications={receivedNotifications}
            preferredLayout={navLayout !== 'sidebar' ? navLayout : 'floating'}
          />
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className={`main-content flex-1 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8 min-w-0 outline-none ${
            navLayout !== 'sidebar' || !isSignedIn ? '!pt-2 sm:!pt-4' : ''
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Persistent Mobile Bottom Navigation Dock for signed-in athletes & coaches */}
      <SignedIn>
        <MobileBottomDock dbUser={dbUser} receivedNotifications={receivedNotifications} />
      </SignedIn>
    </div>
  )
}

function NavLinks({
  dbUser,
  receivedNotifications,
  loading,
  onNavigate,
}: {
  dbUser: UserRecord | null
  receivedNotifications: number
  loading: boolean
  onNavigate?: () => void
}) {
  return (
    <>
      <Link
        to="/dashboard"
        className="sidebar-link"
        activeProps={{ className: 'active' }}
        onClick={onNavigate}
      >
        <span aria-hidden="true" className="material-symbols-outlined">
          dashboard
        </span>
        <span>Dashboard</span>
      </Link>
      <Link
        to="/workouts"
        className="sidebar-link"
        activeProps={{ className: 'active' }}
        onClick={onNavigate}
      >
        <span aria-hidden="true" className="material-symbols-outlined">
          fitness_center
        </span>
        <span>Workouts</span>
      </Link>
      <Link
        to="/health"
        className="sidebar-link"
        activeProps={{ className: 'active' }}
        onClick={onNavigate}
      >
        <span aria-hidden="true" className="material-symbols-outlined">
          monitoring
        </span>
        <span>Health Metrics</span>
      </Link>

      {dbUser && dbUser.role === 'trainer' && (
        <>
          <Link
            to="/clients"
            className="sidebar-link"
            activeProps={{ className: 'active' }}
            onClick={onNavigate}
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              groups
            </span>
            <span>My Clients</span>
          </Link>
          <Link
            to="/programs"
            className="sidebar-link"
            activeProps={{ className: 'active' }}
            onClick={onNavigate}
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              edit_note
            </span>
            <span>Program Builder</span>
          </Link>
        </>
      )}

      {dbUser && dbUser.role === 'individual' && (
        <Link
          to="/my-trainers"
          className="sidebar-link"
          activeProps={{ className: 'active' }}
          onClick={onNavigate}
        >
          <span aria-hidden="true" className="material-symbols-outlined">
            badge
          </span>
          <span>My Trainers</span>
        </Link>
      )}

      {dbUser && (
        <Link
          to="/notifications"
          className="sidebar-link"
          activeProps={{ className: 'active' }}
          onClick={onNavigate}
        >
          <span aria-hidden="true" className="material-symbols-outlined">
            notifications
          </span>
          <span>Notifications</span>
          {receivedNotifications > 0 && (
            <span className="ml-auto rounded-full bg-[var(--secondary-container)] px-2 py-0.5 text-[10px] font-black text-white dark:text-black">
              {receivedNotifications}
            </span>
          )}
        </Link>
      )}

      {dbUser && (
        <Link
          to="/settings"
          className="sidebar-link"
          activeProps={{ className: 'active' }}
          onClick={onNavigate}
        >
          <span aria-hidden="true" className="material-symbols-outlined">
            settings
          </span>
          <span>Settings</span>
        </Link>
      )}

      {!loading && !dbUser && (
        <Link
          to="/onboarding"
          className="sidebar-link"
          activeProps={{ className: 'active' }}
          onClick={onNavigate}
        >
          <span aria-hidden="true" className="material-symbols-outlined">
            assignment_ind
          </span>
          <span>Setup Profile</span>
        </Link>
      )}
    </>
  )
}

function SidebarFooter({ dbUser }: { dbUser: UserRecord | null }) {
  return (
    <div className="border-t border-[var(--line)] pt-4 flex items-center justify-between mt-auto gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <UserButton afterSignOutUrl="/" />
        <div className="text-left min-w-0">
          <p className="text-xs font-semibold text-[var(--on-surface)] truncate max-w-[150px] m-0">
            {dbUser?.name || 'Kyber Athlete'}
          </p>
          <p className="text-[10px] text-[var(--on-surface-variant)] capitalize m-0">
            {dbUser?.role || 'Onboarding'}
          </p>
        </div>
      </div>
      <ThemeToggle />
    </div>
  )
}
