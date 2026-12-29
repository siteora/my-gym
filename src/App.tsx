import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { lazy, Suspense, type ReactNode } from 'react'
import { AppShell } from './components/Layout'
import { OfflineBanner } from './components/OfflineBanner'
import { LogoMark } from './components/Logo'
import { useAuth } from './lib/auth'
import { useI18n } from './lib/i18n'
import Landing from './pages/Landing'
import { LoginPage, RegisterPage, ForgotPage, ResetPasswordPage } from './pages/AuthPages'
import { MfaSetupPage, MfaChallengePage, EmailOtpPage } from './pages/Mfa'
// Everything behind the shell is split out, so a first visit does not download the
// whole app (the exercise library alone is the heaviest page).
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Profile = lazy(() => import('./pages/Profile'))
const Settings = lazy(() => import('./pages/Settings'))
const Roadmap = lazy(() => import('./pages/Roadmap'))
const Workouts = lazy(() => import('./pages/Workouts'))
const Exercises = lazy(() => import('./pages/Exercises'))
const SplitDetail = lazy(() => import('./pages/SplitDetail'))
const Support = lazy(() => import('./pages/Support'))
const Challenges = lazy(() => import('./pages/Challenges'))
const AdminReports = lazy(() => import('./pages/AdminReports'))
const GenderChoice = lazy(() => import('./pages/GenderChoice'))
const LogSession = lazy(() => import('./pages/LogSession'))
const Legal = lazy(() => import('./pages/Legal'))
const AdminOverview = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminOverview })))
const AdminMembers = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminMembers })))
const AdminInvitations = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminInvitations })))
const AdminAudit = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminAudit })))
const AdminSupport = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminSupport })))

function FullLoader() {
  const { t } = useI18n()
  return (
    <div className="grid min-h-screen place-items-center">
      <div className="flex flex-col items-center gap-4">
        <div className="anim-float"><LogoMark size={54} /></div>
        <div className="text-xs text-chrome-muted">{t('common.loading')}</div>
      </div>
    </div>
  )
}

function Protected({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { session, profile, loading, mfaRequired, hasVerifiedFactor, mfaMethod, recovery } = useAuth()
  const { t } = useI18n()
  if (loading) return <FullLoader />
  if (!session) return <Navigate to="/login" replace />
  // A recovery session may only set a new password. Every other route, including the
  // second step, stays closed to it until the password is set and the user signs in.
  if (recovery) return <Navigate to="/reset-password" replace />
  if (mfaRequired) {
    const target = mfaMethod === 'email' ? '/mfa/email' : hasVerifiedFactor ? '/mfa' : '/mfa/setup'
    return <Navigate to={target} replace />
  }
  if (!profile) return <FullLoader />
  if (profile.status === 'suspended') {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="glass max-w-sm p-8 text-center">
          <LogoMark size={44} />
          <p className="mt-4 text-sm text-chrome">{t('auth.suspended')}</p>
        </div>
      </div>
    )
  }
  // Members pick their track once, before anything else. Admins keep their existing view.
  if (profile.role !== 'admin' && !profile.gender) return <Navigate to="/choose-gender" replace />
  if (adminOnly && profile.role !== 'admin') return <Navigate to="/app" replace />
  return <AppShell>{children}</AppShell>
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { session, loading, mfaRequired, hasVerifiedFactor, mfaMethod, recovery } = useAuth()
  if (loading) return <FullLoader />
  if (session && recovery) return <Navigate to="/reset-password" replace />
  if (session && !mfaRequired) return <Navigate to="/app" replace />
  if (session && mfaRequired) {
    const target = mfaMethod === 'email' ? '/mfa/email' : hasVerifiedFactor ? '/mfa' : '/mfa/setup'
    return <Navigate to={target} replace />
  }
  return <>{children}</>
}

function LandingRoute() {
  const { session, loading, mfaRequired, hasVerifiedFactor, mfaMethod, recovery } = useAuth()
  if (loading) return <FullLoader />
  if (session && recovery) return <Navigate to="/reset-password" replace />
  if (session && !mfaRequired) return <Navigate to="/app" replace />
  if (session && mfaRequired) {
    const target = mfaMethod === 'email' ? '/mfa/email' : hasVerifiedFactor ? '/mfa' : '/mfa/setup'
    return <Navigate to={target} replace />
  }
  return <Landing />
}

/** The choice screen is only for a signed-in member who has no track yet. */
function GenderRoute() {
  const { session, profile, loading, mfaRequired, recovery } = useAuth()
  if (loading) return <FullLoader />
  if (!session) return <Navigate to="/login" replace />
  if (recovery) return <Navigate to="/reset-password" replace />
  if (mfaRequired) return <Navigate to="/mfa" replace />
  if (!profile) return <FullLoader />
  if (profile.gender || profile.role === 'admin') return <Navigate to="/app" replace />
  return <GenderChoice />
}

export default function App() {
  return (
    <HashRouter>
      <OfflineBanner />
      <Suspense fallback={<FullLoader />}>
      <Routes>
        <Route path="/" element={<LandingRoute />} />
        <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
        <Route path="/forgot-password" element={<PublicOnly><ForgotPage /></PublicOnly>} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/mfa" element={<MfaChallengePage />} />
        <Route path="/mfa/setup" element={<MfaSetupPage />} />
        <Route path="/mfa/email" element={<EmailOtpPage />} />
        <Route path="/choose-gender" element={<GenderRoute />} />
        <Route path="/legal/:kind" element={<Legal />} />

        <Route path="/app" element={<Protected><Dashboard /></Protected>} />
        <Route path="/app/profile" element={<Protected><Profile /></Protected>} />
        <Route path="/app/settings" element={<Protected><Settings /></Protected>} />
        <Route path="/app/workouts" element={<Protected><Workouts /></Protected>} />
        <Route path="/app/exercises" element={<Protected><Exercises /></Protected>} />
        <Route path="/app/splits/:slug" element={<Protected><SplitDetail /></Protected>} />
        <Route path="/app/log/:sessionId" element={<Protected><LogSession /></Protected>} />
        <Route path="/app/roadmap" element={<Protected><Roadmap /></Protected>} />
        <Route path="/app/support" element={<Protected><Support /></Protected>} />
        <Route path="/app/challenges" element={<Protected><Challenges /></Protected>} />

        <Route path="/admin" element={<Protected adminOnly><AdminOverview /></Protected>} />
        <Route path="/admin/members" element={<Protected adminOnly><AdminMembers /></Protected>} />
        <Route path="/admin/invitations" element={<Protected adminOnly><AdminInvitations /></Protected>} />
        <Route path="/admin/audit" element={<Protected adminOnly><AdminAudit /></Protected>} />
        <Route path="/admin/support" element={<Protected adminOnly><AdminSupport /></Protected>} />
        <Route path="/admin/reports" element={<Protected adminOnly><AdminReports /></Protected>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </HashRouter>
  )
}
