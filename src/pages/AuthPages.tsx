import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Mail, KeyRound, ShieldCheck, Languages, AlertCircle } from 'lucide-react'
import { Logo, LogoMark } from '../components/Logo'
import { Button, Field, Input, Card } from '../components/ui'
import { useI18n } from '../lib/i18n'
import { signInWithPassword, signInWithMagicLink, signUpWithInvite, sendReset, checkInvitation, useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { t, lang, setLang } = useI18n()
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 start-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-neon/10 blur-[130px] anim-glow" />
      </div>
      <div className="relative w-full max-w-[430px]">
        <div className="mb-7 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-xs text-chrome-muted hover:text-chrome">
            <ArrowLeft className="h-3.5 w-3.5" /> MY GYM
          </Link>
          <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="flex items-center gap-1.5 text-xs text-chrome-muted hover:text-chrome">
            <Languages className="h-3.5 w-3.5" /> {lang === 'ar' ? 'English' : 'العربية'}
          </button>
        </div>
        <Card className="p-6 sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <LogoMark size={44} />
            <h1 className="mt-4 font-display text-xl font-700 text-chrome">{title}</h1>
            {subtitle && <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-chrome-muted">{subtitle}</p>}
          </div>
          {children}
        </Card>
        <p className="mt-6 text-center text-[11px] text-chrome-faint">
          <Link to="/legal/terms" className="hover:text-chrome">{t('legal.terms')}</Link>
          <span className="mx-2">·</span>
          <Link to="/legal/privacy" className="hover:text-chrome">{t('legal.privacy')}</Link>
        </p>
      </div>
    </div>
  )
}

export function ErrorNote({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{text}</span>
    </div>
  )
}

export function LoginPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const singleStep = params.get('single') === '1'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [magicSent, setMagicSent] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    const { error } = await signInWithPassword(email.trim(), password)
    setBusy(false)
    if (error) { setErr(error.message); return }
    navigate('/app')
  }

  const magic = async () => {
    if (!email.trim()) { setErr(t('auth.email')); return }
    setErr(''); setBusy(true)
    const { error } = await signInWithMagicLink(email.trim())
    setBusy(false)
    if (error) { setErr(error.message); return }
    setMagicSent(true)
  }

  return (
    <AuthShell title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
      {singleStep && <div className="mb-4"><ErrorNote text={t('auth.single.banner')} /></div>}
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('auth.email')} htmlFor="email">
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        <Field label={t('auth.password')} htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </Field>
        {err && <ErrorNote text={err} />}
        {magicSent && <div className="rounded-xl border border-neon/25 bg-neon/10 px-3.5 py-2.5 text-xs text-neon">{t('auth.magic.sent')}</div>}
        <Button type="submit" loading={busy} className="w-full">{t('auth.signin')}</Button>
      </form>
      <div className="mt-4 flex items-center justify-between text-xs">
        <button onClick={magic} className="flex items-center gap-1.5 text-chrome-muted hover:text-neon"><Mail className="h-3.5 w-3.5" /> {t('auth.magic')}</button>
        <Link to="/forgot-password" className="text-chrome-muted hover:text-neon">{t('auth.forgot')}</Link>
      </div>
      <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-chrome-faint">
        <span className="h-px flex-1 bg-white/[0.08]" /><span>or</span><span className="h-px flex-1 bg-white/[0.08]" />
      </div>
      <button disabled title={t('auth.google.off')}
        className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-sm text-chrome-faint">
        {t('auth.google')}
      </button>
      <p className="mt-2 text-center text-[10px] text-chrome-faint">{t('auth.google.off')}</p>
      <p className="mt-5 text-center text-xs text-chrome-muted">
        <Link to="/register" className="text-neon hover:underline">{t('landing.cta2')}</Link>
      </p>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('invite') ?? '')
  const [checked, setChecked] = useState<null | { valid: boolean; reason?: string }>(null)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [terms, setTerms] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  const verifyCode = async () => {
    if (!code.trim()) return
    setChecked(await checkInvitation(code) as any)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!terms) { setErr(t('auth.terms')); return }
    if (!checked?.valid) { setErr(t('auth.invite.invalid')); return }
    if (password.length < 10) { setErr('Password must be at least 10 characters'); return }
    setBusy(true)
    const { error } = await signUpWithInvite({ email: email.trim(), password, fullName: fullName.trim(), inviteCode: code.trim().toUpperCase(), language: 'ar' })
    setBusy(false)
    if (error) { setErr(error.message); return }
    setDone(true)
  }

  if (done) {
    return (
      <AuthShell title={t('auth.verify.title')} subtitle={t('auth.verify.body')}>
        <Link to="/login" className="btn-primary w-full">{t('auth.signin')}</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t('auth.register.title')} subtitle={t('auth.register.subtitle')}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('auth.invite')} htmlFor="invite">
          <div className="flex gap-2">
            <Input id="invite" value={code} onChange={(e) => { setCode(e.target.value); setChecked(null) }} placeholder="XXXXXXXXXXXX" className="uppercase" />
            <Button type="button" variant="ghost" onClick={verifyCode} className="shrink-0 px-3">{t('auth.invite.check')}</Button>
          </div>
          {checked && (
            <p className={`mt-1.5 text-[11px] ${checked.valid ? 'text-neon' : 'text-red-300'}`}>
              {checked.valid ? t('auth.invite.valid') : `${t('auth.invite.invalid')} (${checked.reason})`}
            </p>
          )}
        </Field>
        <Field label={t('auth.fullname')} htmlFor="name">
          <Input id="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label={t('auth.email')} htmlFor="remail">
          <Input id="remail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label={t('auth.password')} htmlFor="rpass" hint="10+ characters">
          <Input id="rpass" type="password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <label className="flex items-start gap-2.5 text-[11px] leading-relaxed text-chrome-muted">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#3DFF9E]" />
          <span>{t('auth.terms')}</span>
        </label>
        {err && <ErrorNote text={err} />}
        <Button type="submit" loading={busy} className="w-full">{t('auth.create')}</Button>
      </form>
      <p className="mt-4 text-center text-xs text-chrome-muted">
        <Link to="/login" className="text-neon hover:underline">{t('auth.signin')}</Link>
      </p>
    </AuthShell>
  )
}

export function ForgotPage() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await sendReset(email.trim())
    setBusy(false)
    if (error) setErr(error.message); else setSent(true)
  }
  return (
    <AuthShell title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle')}>
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-neon/25 bg-neon/10 px-3.5 py-3 text-xs text-neon">{t('auth.reset.sent')}</div>
          <Link to="/login" className="btn-ghost w-full">{t('auth.signin')}</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t('auth.email')} htmlFor="femail"><Input id="femail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {err && <ErrorNote text={err} />}
          <Button type="submit" loading={busy} className="w-full">{t('auth.reset.send')}</Button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { session, loading, clearRecovery } = useAuth()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) { setErr(error.message); return }
    // The link's session exists only to set this password. Close it so the user signs in
    // again with the new password and still passes the second step.
    clearRecovery()
    await supabase.auth.signOut()
    setOk(true)
    setTimeout(() => navigate('/login'), 2000)
  }
  const usable = Boolean(session)
  return (
    <AuthShell title={t('auth.newpass.title')}>
      {ok ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-neon/25 bg-neon/10 px-3.5 py-3 text-xs text-neon">{t('auth.newpass.done')}</div>
          <div className="text-xs text-chrome-muted">{t('auth.newpass.signin')}</div>
        </div>
      ) : loading ? (
        <div className="text-xs text-chrome-muted">{t('common.loading')}</div>
      ) : !usable ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-3 text-xs text-amber-200">{t('auth.newpass.expired')}</div>
          <Link to="/forgot-password" className="btn-ghost w-full">{t('auth.newpass.request')}</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t('auth.password')} htmlFor="npass"><Input id="npass" type="password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          {err && <ErrorNote text={err} />}
          <Button type="submit" loading={busy} className="w-full">{t('auth.newpass.save')}</Button>
        </form>
      )}
    </AuthShell>
  )
}

export function SecurityBadge() {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-2 text-[11px] text-chrome-faint">
      <ShieldCheck className="h-3.5 w-3.5 text-neon/80" /> {t('landing.stat2')}
    </div>
  )
}
