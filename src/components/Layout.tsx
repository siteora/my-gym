import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, User, Settings, Map, ShieldCheck, Users, Ticket, ScrollText, Dumbbell, LibraryBig,
  LogOut, ChevronLeft, ChevronRight, Languages, Menu, X, LifeBuoy, Target, BarChart3,
} from 'lucide-react'
import { NotificationsBell } from './NotificationsBell'
import { Tour } from './Tour'
import { Logo, LogoMark } from './Logo'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'

type Item = { to: string; label: string; icon: ReactNode; end?: boolean }

function useNav() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const member: Item[] = [
    { to: '/app', label: t('nav.dashboard'), icon: <LayoutDashboard className="h-[18px] w-[18px]" />, end: true },
    { to: '/app/workouts', label: t('nav.workouts'), icon: <Dumbbell className="h-[18px] w-[18px]" /> },
    { to: '/app/exercises', label: t('nav.exercises'), icon: <LibraryBig className="h-[18px] w-[18px]" /> },
    { to: '/app/profile', label: t('nav.profile'), icon: <User className="h-[18px] w-[18px]" /> },
    { to: '/app/settings', label: t('nav.settings'), icon: <Settings className="h-[18px] w-[18px]" /> },
    { to: '/app/roadmap', label: t('nav.roadmap'), icon: <Map className="h-[18px] w-[18px]" /> },
    { to: '/app/challenges', label: t('nav.challenges'), icon: <Target className="h-[18px] w-[18px]" /> },
    { to: '/app/support', label: t('nav.support'), icon: <LifeBuoy className="h-[18px] w-[18px]" /> },
  ]
  const admin: Item[] = profile?.role === 'admin' ? [
    { to: '/admin', label: t('nav.overview'), icon: <ShieldCheck className="h-[18px] w-[18px]" />, end: true },
    { to: '/admin/members', label: t('nav.members'), icon: <Users className="h-[18px] w-[18px]" /> },
    { to: '/admin/invitations', label: t('nav.invitations'), icon: <Ticket className="h-[18px] w-[18px]" /> },
    { to: '/admin/audit', label: t('nav.audit'), icon: <ScrollText className="h-[18px] w-[18px]" /> },
    { to: '/admin/reports', label: t('nav.reports'), icon: <BarChart3 className="h-[18px] w-[18px]" /> },
    { to: '/admin/support', label: t('nav.support'), icon: <LifeBuoy className="h-[18px] w-[18px]" /> },
  ] : []
  return { member, admin }
}

function NavRow({ item, collapsed, onClick }: { item: Item; collapsed: boolean; onClick?: () => void }) {
  return (
    <NavLink to={item.to} end={item.end} onClick={onClick}
      className={({ isActive }) =>
        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-300 ${
          isActive ? 'bg-neon/10 text-neon shadow-[inset_0_0_0_1px_rgba(61,255,158,0.18)]' : 'text-chrome-muted hover:bg-white/[0.04] hover:text-chrome'
        }`}>
      <span className="shrink-0">{item.icon}</span>
      {!collapsed && <span className="truncate">{item.label}</span>}
    </NavLink>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n()
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [tourOff, setTourOff] = useState(false)
  const { member, admin } = useNav()

  const doSignOut = async () => { await signOut(); navigate('/') }

  const SidebarBody = ({ collapsed: c }: { collapsed: boolean }) => (
    <>
      <div className={`flex items-center ${c ? 'justify-center' : 'justify-between'} px-3 py-5`}>
        {c ? <LogoMark size={30} /> : <Logo size={32} />}
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-2">
        {member.map((i) => <NavRow key={i.to} item={i} collapsed={c} onClick={() => setMobileOpen(false)} />)}
        {admin.length > 0 && (
          <>
            {!c && <div className="mt-5 mb-1 px-3 text-[10px] uppercase tracking-[0.24em] text-chrome-faint">{t('nav.admin')}</div>}
            <div className="mt-4 border-t border-white/5 pt-3" />
            {admin.map((i) => <NavRow key={i.to} item={i} collapsed={c} onClick={() => setMobileOpen(false)} />)}
          </>
        )}
      </nav>
      <div className="border-t border-white/5 p-3">
        <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-chrome-muted hover:bg-white/[0.04] hover:text-chrome">
          <Languages className="h-[18px] w-[18px]" />
          {!c && <span>{lang === 'ar' ? 'English' : 'العربية'}</span>}
        </button>
        <button onClick={doSignOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-chrome-muted hover:bg-red-500/10 hover:text-red-300">
          <LogOut className="h-[18px] w-[18px]" />
          {!c && <span>{t('nav.signout')}</span>}
        </button>
      </div>
    </>
  )

  return (
    <div className="min-h-screen">
      {/* desktop sidebar */}
      <aside className={`fixed inset-y-0 start-0 z-40 hidden flex-col border-e border-white/5 bg-ink-950/70 backdrop-blur-xl transition-all duration-300 lg:flex ${collapsed ? 'w-[76px]' : 'w-[248px]'}`}>
        <SidebarBody collapsed={collapsed} />
        <button onClick={() => setCollapsed((v) => !v)}
          className="absolute -end-3 top-24 grid h-6 w-6 place-items-center rounded-full border border-white/10 bg-ink-900 text-chrome-muted hover:text-neon">
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>
      </aside>

      {/* mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 start-0 flex w-[268px] flex-col border-e border-white/10 bg-ink-950">
            <button onClick={() => setMobileOpen(false)} className="absolute end-3 top-5 text-chrome-muted"><X className="h-5 w-5" /></button>
            <SidebarBody collapsed={false} />
          </aside>
        </div>
      )}

      <div className={`transition-all duration-300 ${collapsed ? 'lg:ps-[76px]' : 'lg:ps-[248px]'}`}>
        {/* top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/5 bg-ink-950/70 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="text-chrome-muted lg:hidden"><Menu className="h-5 w-5" /></button>
            <div className="lg:hidden"><Logo size={26} showWord={false} /></div>
            <div className="hidden text-xs text-chrome-faint lg:block">
              {profile?.role === 'admin' ? t('nav.admin') : t('brand.tagline')}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <NotificationsBell />
            <span className="hidden text-xs text-chrome-muted sm:block">{profile?.full_name || profile?.email}</span>
            <div className="grid h-9 w-9 place-items-center rounded-full border border-neon/25 bg-neon/10 text-xs font-semibold text-neon">
              {(profile?.full_name || profile?.email || 'M').slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:pb-12">{children}</main>

        {profile && profile.role === 'member' && !profile.tour_completed && !tourOff && (
          <Tour onClose={() => setTourOff(true)} />
        )}

        <footer className="mx-auto w-full max-w-[1180px] px-4 pb-28 text-center text-[11px] text-chrome-faint sm:px-6 lg:pb-8">
          <a href="https://github.com/kinetic-place/exercises-db" target="_blank" rel="noopener" className="hover:text-chrome">{t('ex.credit')}</a>
        </footer>
      </div>

      {/* mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-ink-950/85 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {[member[0], member[1], member[2], member.find((m) => m.to === '/app/challenges') ?? member[3], member[3]].filter(Boolean).map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end}
              className={({ isActive }) => `flex flex-col items-center gap-1 py-3 text-[10px] ${isActive ? 'text-neon' : 'text-chrome-faint'}`}>
              {i.icon}
              <span>{i.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
