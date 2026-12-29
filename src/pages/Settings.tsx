import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Trash2, Bell, Lock, Globe, Volume2, Moon, ShieldCheck, KeyRound, Dumbbell, Sparkles, Compass } from 'lucide-react'
import { Card, Button, Field, Input, SectionTitle, Spinner, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { createClient } from '@supabase/supabase-js'

export default function Settings() {
  const { t, lang, setLang } = useI18n()
  const { profile, session, refresh } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [factors, setFactors] = useState<{ id: string; status: string }[]>([])
  const [mfaBusy, setMfaBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [method, setMethod] = useState<'totp' | 'email'>('totp')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sounds, setSounds] = useState({ enabled: true, choice: 'chime' })
  const [notif, setNotif] = useState({
    workout_reminders: true, water_reminders: true, daily_reminders: true,
    personal_record_alerts: true, achievement_alerts: true, security_alerts: true,
    channel_in_app: true, channel_push: false, channel_email: false,
  })
  const [quiet, setQuiet] = useState({ enabled: false, start_time: '22:00', end_time: '07:00' })
  const [consents, setConsents] = useState<Record<string, boolean>>({ ai_personalization: false, progress_sharing: false })
  const [pwCur, setPwCur] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwCode, setPwCode] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwErr, setPwErr] = useState('')

  useEffect(() => {
    if (!profile) return
    ;(async () => {
      const [s, n, q, c] = await Promise.all([
        supabase.from('member_settings').select('*').eq('user_id', profile.id).maybeSingle(),
        supabase.from('notification_preferences').select('*').eq('user_id', profile.id).maybeSingle(),
        supabase.from('quiet_hours').select('*').eq('user_id', profile.id).maybeSingle(),
        supabase.from('privacy_consents').select('kind,granted').eq('user_id', profile.id),
      ])
      if (s.data) setSounds({ enabled: s.data.sounds_enabled, choice: s.data.sound_choice })
      if (n.data) setNotif({
        workout_reminders: n.data.workout_reminders, water_reminders: n.data.water_reminders,
        daily_reminders: n.data.daily_reminders, personal_record_alerts: n.data.personal_record_alerts,
        achievement_alerts: n.data.achievement_alerts, security_alerts: n.data.security_alerts,
        channel_in_app: n.data.channel_in_app, channel_push: n.data.channel_push, channel_email: n.data.channel_email,
      })
      if (q.data) setQuiet({ enabled: q.data.enabled, start_time: q.data.start_time.slice(0, 5), end_time: q.data.end_time.slice(0, 5) })
      const map: Record<string, boolean> = {}
      for (const row of c.data ?? []) map[row.kind] = row.granted
      setConsents({ ai_personalization: Boolean(map.ai_personalization), progress_sharing: Boolean(map.progress_sharing) })
      const { data: secRow } = await supabase.from('user_security').select('mfa_method').eq('user_id', profile.id).maybeSingle()
      setMethod((secRow?.mfa_method as 'totp' | 'email') ?? 'totp')
      const { data: f } = await supabase.auth.mfa.listFactors()
      setFactors((f?.totp ?? []).map((x) => ({ id: x.id, status: x.status })))
      setLoading(false)
    })()
  }, [profile])

  const changePassword = async () => {
    const email = profile?.email || session?.user.email || ''
    if (!email) return
    setPwBusy(true); setPwErr('')
    // Confirm the current password and the authenticator code on a throwaway client, so the
    // live session is untouched, then change the password from that second-factor session.
    const probe = createClient(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    )
    const { error: e1 } = await probe.auth.signInWithPassword({ email, password: pwCur })
    if (e1) { setPwBusy(false); setPwErr(t('settings.pw.wrong')); return }
    const factorId = factors.find((f) => f.status === 'verified')?.id
    if (!factorId) { setPwBusy(false); setPwErr(t('settings.pw.no_factor')); return }
    const { data: ch, error: e2 } = await probe.auth.mfa.challenge({ factorId })
    if (e2 || !ch) { setPwBusy(false); setPwErr(e2?.message ?? t('settings.pw.badcode')); return }
    const { error: e3 } = await probe.auth.mfa.verify({ factorId, challengeId: ch.id, code: pwCode.replace(/\D/g, '') })
    if (e3) { setPwBusy(false); setPwErr(t('settings.pw.badcode')); return }
    const { error: e4 } = await probe.auth.updateUser({ password: pwNew })
    await probe.auth.signOut()
    setPwBusy(false)
    if (e4) { setPwErr(e4.message); return }
    toast('ok', t('settings.pw.done'))
    await supabase.auth.signOut()
    navigate('/login')
  }

  const setGender = async (g: 'male' | 'female') => {
    if (!profile || profile.gender === g) return
    const { error } = await supabase.rpc('set_my_gender', { p_gender: g })
    if (error) { toast('err', error.message); return }
    await refresh()
    toast('ok', t('common.saved'))
  }

  const persist = async () => {
    if (!profile) return
    setBusy(true)
    const results = await Promise.all([
      supabase.from('member_settings').update({ language: lang, sounds_enabled: sounds.enabled, sound_choice: sounds.choice }).eq('user_id', profile.id),
      supabase.from('notification_preferences').update(notif).eq('user_id', profile.id),
      supabase.from('quiet_hours').update({ enabled: quiet.enabled, start_time: quiet.start_time, end_time: quiet.end_time }).eq('user_id', profile.id),
      supabase.from('privacy_consents').upsert([
        { user_id: profile.id, kind: 'ai_personalization', granted: consents.ai_personalization, granted_at: consents.ai_personalization ? new Date().toISOString() : null, revoked_at: consents.ai_personalization ? null : new Date().toISOString() },
        { user_id: profile.id, kind: 'progress_sharing', granted: consents.progress_sharing, granted_at: consents.progress_sharing ? new Date().toISOString() : null, revoked_at: consents.progress_sharing ? null : new Date().toISOString() },
      ], { onConflict: 'user_id,kind' }),
    ])
    setBusy(false)
    const bad = results.find((r) => r.error)
    if (bad?.error) { toast('err', bad.error.message); return }
    toast('ok', t('settings.saved'))
  }

  const exportData = async () => {
    const { data, error } = await supabase.rpc('export_my_data')
    if (error) { toast('err', error.message); return }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `my-gym-data-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  // Workout history as CSV: sessions with their sets, straight from the member's own rows.
  const exportWorkoutsCsv = async () => {
    if (!profile) return
    const { data: sessions, error } = await supabase.from('workout_sessions')
      .select('id,name,status,started_at,completed_at,total_volume_kg')
      .eq('owner_id', profile.id).order('started_at', { ascending: false })
    if (error) { toast('err', error.message); return }
    const ids = (sessions ?? []).map((s: any) => s.id)
    let sets: any[] = []
    if (ids.length) {
      const { data } = await supabase.from('workout_sets')
        .select('session_id,exercise_id,set_number,reps,weight_kg,completed_at').in('session_id', ids)
      sets = data ?? []
    }
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const head = ['session_started_at', 'session_name', 'status', 'total_volume_kg', 'set_number', 'exercise_id', 'reps', 'weight_kg', 'set_completed_at']
    const rows = [] as string[]
    for (const s of sessions ?? []) {
      const mine = sets.filter((x) => x.session_id === (s as any).id)
      if (!mine.length) rows.push([s.started_at, s.name, s.status, s.total_volume_kg, '', '', '', '', ''].map(esc).join(','))
      for (const st of mine) {
        rows.push([s.started_at, s.name, s.status, s.total_volume_kg, st.set_number, st.exercise_id, st.reps, st.weight_kg, st.completed_at].map(esc).join(','))
      }
    }
    const csv = [head.join(','), ...rows].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `mygym-workouts-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const requestDeletion = async () => {
    const { error } = await supabase.rpc('request_account_deletion', { p_reason: 'requested from settings' })
    if (error) { toast('err', error.message); return }
    toast('ok', t('settings.data.deleted'))
  }

  const chooseMethod = async (m: 'totp' | 'email') => {
    if (!profile || m !== 'totp') return
    setMethod(m)
    const { error } = await supabase.rpc('set_mfa_method', { p_method: m })
    if (error) { toast('err', error.message); return }
    localStorage.setItem('mygym.mfa_method', m)
    sessionStorage.removeItem('mygym.email2fa')
    toast('ok', t('common.saved'))
  }

  const resetMfa = async () => {
    setMfaBusy(true)
    for (const f of factors) {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id })
      if (error) { toast('err', error.message); setMfaBusy(false); return }
    }
    const { error: rcErr } = await supabase.rpc('set_recovery_codes', { p_hashes: [] as string[] })
    if (rcErr) toast('err', rcErr.message)
    setMfaBusy(false)
    navigate('/mfa/setup')
  }

  if (loading) return <Spinner label={t('common.loading')} />

  const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5">
      <span className="text-xs text-chrome-muted">{label}</span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-neon/80' : 'bg-white/[0.12]'}`}
        onClick={(e) => { e.preventDefault(); onChange(!checked) }}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-ink-950 transition-all ${checked ? 'start-4.5 translate-x-0' : 'start-0.5'}`}
          style={{ insetInlineStart: checked ? '1.125rem' : '0.125rem' }} />
      </span>
    </label>
  )

  return (
    <div className="space-y-6">
      <div>
        <div className="kicker mb-1">{t('settings.title')}</div>
        <h1 className="font-display text-2xl font-700 text-chrome">{t('settings.title')}</h1>
        <p className="mt-1 text-sm text-chrome-muted">{t('settings.subtitle')}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="card-pad">
          <SectionTitle kicker={<ShieldCheck /> as any} title={t('settings.security')} />
          <div className={`rounded-xl border px-3.5 py-2.5 text-xs ${factors.some((f) => f.status === 'verified') ? 'border-neon/25 bg-neon/10 text-neon' : 'border-amber-400/25 bg-amber-400/10 text-amber-200'}`}>
            {factors.some((f) => f.status === 'verified') ? t('settings.security.enrolled') : t('settings.security.none')}
          </div>
          <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('settings.security.method')}</div>
          <p className="mt-1 text-[10px] text-chrome-faint">{t('settings.security.method.hint')}</p>
          <div className="mt-2 grid gap-2">
            <button onClick={() => chooseMethod('totp')}
              className={`rounded-xl border px-3 py-2 text-start text-xs ${method === 'totp' ? 'border-neon/40 bg-neon/10 text-neon' : 'border-white/10 text-chrome-muted'}`}>
              {t('settings.security.method.totp')}
            </button>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-chrome-faint">{t('settings.security.body')}</p>
          {!confirmReset ? (
            <Button variant="ghost" className="mt-3 w-full !justify-start" onClick={() => setConfirmReset(true)}>
              <KeyRound className="h-4 w-4" /> {t('settings.security.reset')}
            </Button>
          ) : (
            <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3">
              <p className="text-[11px] leading-relaxed text-amber-200">{t('settings.security.confirm')}</p>
              <div className="mt-2.5 flex gap-2">
                <Button variant="danger" className="btn-sm flex-1" onClick={resetMfa} loading={mfaBusy}>{t('common.yes')}</Button>
                <Button variant="ghost" className="btn-sm flex-1" onClick={() => setConfirmReset(false)}>{t('common.cancel')}</Button>
              </div>
            </div>
          )}
        </Card>

        <Card className="card-pad">
          <SectionTitle kicker={<Lock /> as any} title={t('settings.pw.title')} />
          {factors.some((f) => f.status === 'verified') ? (
            <div className="grid gap-3">
              <Field label={t('settings.pw.current')} htmlFor="pwcur"><Input id="pwcur" type="password" autoComplete="current-password" value={pwCur} onChange={(e) => setPwCur(e.target.value)} /></Field>
              <Field label={t('settings.pw.new')} htmlFor="pwnew"><Input id="pwnew" type="password" autoComplete="new-password" minLength={10} value={pwNew} onChange={(e) => setPwNew(e.target.value)} /></Field>
              <Field label={t('settings.pw.code')} htmlFor="pwcode"><Input id="pwcode" inputMode="numeric" autoComplete="one-time-code" value={pwCode} onChange={(e) => setPwCode(e.target.value)} /></Field>
              <p className="text-[10px] leading-relaxed text-chrome-faint">{t('settings.pw.hint')}</p>
              {pwErr && <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200">{pwErr}</div>}
              <Button onClick={changePassword} loading={pwBusy}
                disabled={!pwCur || pwNew.length < 10 || pwCode.replace(/\D/g, '').length !== 6}>{t('settings.pw.save')}</Button>
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed text-chrome-faint">{t('settings.pw.need_setup')}</p>
          )}
        </Card>

        <Card className="card-pad">
          <SectionTitle kicker={<Dumbbell /> as any} title={t('settings.gender.title')} />
          <p className="text-[11px] leading-relaxed text-chrome-faint">{t('settings.gender.body')}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(['male', 'female'] as const).map((g) => (
              <button key={g} onClick={() => setGender(g)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs ${profile?.gender === g ? 'border-neon/40 bg-neon/10 text-neon' : 'border-white/10 text-chrome-muted'}`}>
                {g === 'male' ? <Dumbbell className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                {t(g === 'male' ? 'gender.male' : 'gender.female')}
              </button>
            ))}
          </div>
        </Card>

        <Card className="card-pad">
          <SectionTitle kicker={<Globe /> as any} title={t('settings.language')} />
          <div className="grid grid-cols-2 gap-2">
            {(['ar', 'en'] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)}
                className={`rounded-xl border px-3 py-2.5 text-xs ${lang === l ? 'border-neon/40 bg-neon/10 text-neon' : 'border-white/10 text-chrome-muted'}`}>
                {l === 'ar' ? t('common.arabic') : t('common.english')}
              </button>
            ))}
          </div>
          <div className="mt-5 space-y-2">
            <div className="flex items-center gap-2 text-xs text-chrome-muted"><Volume2 className="h-3.5 w-3.5 text-neon/80" /> {t('settings.sounds')}</div>
            <Toggle checked={sounds.enabled} onChange={(v) => setSounds({ ...sounds, enabled: v })} label={t('settings.sounds.enabled')} />
            <Field label={t('settings.sound.choice')} htmlFor="snd">
              <select id="snd" className="input" value={sounds.choice} onChange={(e) => setSounds({ ...sounds, choice: e.target.value })}>
                {['chime', 'pulse', 'bell', 'none'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </div>
        </Card>

        <Card className="card-pad">
          <SectionTitle kicker={<Bell /> as any} title={t('settings.notifications')} />
          <div className="space-y-2">
            <Toggle checked={notif.workout_reminders} onChange={(v) => setNotif({ ...notif, workout_reminders: v })} label={t('settings.notif.workout')} />
            <Toggle checked={notif.water_reminders} onChange={(v) => setNotif({ ...notif, water_reminders: v })} label={t('settings.notif.water')} />
            <Toggle checked={notif.daily_reminders} onChange={(v) => setNotif({ ...notif, daily_reminders: v })} label={t('settings.notif.daily')} />
            <Toggle checked={notif.personal_record_alerts} onChange={(v) => setNotif({ ...notif, personal_record_alerts: v })} label={t('settings.notif.pr')} />
            <Toggle checked={notif.achievement_alerts} onChange={(v) => setNotif({ ...notif, achievement_alerts: v })} label={t('settings.notif.achievements')} />
            <Toggle checked={notif.security_alerts} onChange={(v) => setNotif({ ...notif, security_alerts: v })} label={t('settings.notif.security')} />
          </div>
          <div className="mt-4 text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('settings.notif.channels')}</div>
          <div className="mt-2 space-y-2">
            <Toggle checked={notif.channel_in_app} onChange={(v) => setNotif({ ...notif, channel_in_app: v })} label={t('settings.notif.inapp')} />
            <Toggle checked={notif.channel_push} onChange={(v) => setNotif({ ...notif, channel_push: v })} label={t('settings.notif.push')} />
            <Toggle checked={notif.channel_email} onChange={(v) => setNotif({ ...notif, channel_email: v })} label={t('settings.notif.email')} />
          </div>
        </Card>

        <Card className="card-pad">
          <SectionTitle kicker={<Moon /> as any} title={t('settings.quiet')} />
          <Toggle checked={quiet.enabled} onChange={(v) => setQuiet({ ...quiet, enabled: v })} label={t('settings.quiet.enabled')} />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label={t('settings.quiet.from')} htmlFor="qf">
              <input id="qf" type="time" className="input" value={quiet.start_time} onChange={(e) => setQuiet({ ...quiet, start_time: e.target.value })} />
            </Field>
            <Field label={t('settings.quiet.to')} htmlFor="qt">
              <input id="qt" type="time" className="input" value={quiet.end_time} onChange={(e) => setQuiet({ ...quiet, end_time: e.target.value })} />
            </Field>
          </div>
        </Card>

        <Card className="card-pad">
          <SectionTitle kicker={<Lock /> as any} title={t('settings.privacy')} />
          <div className="space-y-2">
            <Toggle checked={consents.ai_personalization} onChange={(v) => setConsents({ ...consents, ai_personalization: v })} label={t('settings.privacy.ai')} />
            <Toggle checked={consents.progress_sharing} onChange={(v) => setConsents({ ...consents, progress_sharing: v })} label={t('settings.privacy.share')} />
          </div>
          <p className="mt-3 text-[10px] text-chrome-faint">{t('settings.privacy.note')}</p>
          <div className="mt-5 space-y-2">
            <div className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('settings.data')}</div>
            <Button variant="ghost" className="w-full !justify-start" onClick={async () => {
              if (!profile) return
              await supabase.from('profiles').update({ tour_completed: false }).eq('id', profile.id)
              window.location.reload()
            }}><Compass className="h-4 w-4" /> {t('settings.tour.restart')}</Button>
            <Button variant="ghost" className="w-full !justify-start" onClick={exportData}><Download className="h-4 w-4" /> {t('settings.data.export')}</Button>
            <Button variant="ghost" className="w-full !justify-start" onClick={exportWorkoutsCsv}><Download className="h-4 w-4" /> {t('settings.data.csv')}</Button>
            {!confirmDelete ? (
              <Button variant="danger" className="w-full !justify-start" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /> {t('settings.data.delete')}</Button>
            ) : (
              <div className="rounded-xl border border-red-400/30 bg-red-500/5 p-3">
                <p className="text-[11px] leading-relaxed text-red-200">{t('settings.data.delete.confirm')}</p>
                <div className="mt-2.5 flex gap-2">
                  <Button variant="danger" className="btn-sm flex-1" onClick={requestDeletion}>{t('common.yes')}</Button>
                  <Button variant="ghost" className="btn-sm flex-1" onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button onClick={persist} loading={busy}>{busy ? t('common.saving') : t('common.save')}</Button>
      </div>
    </div>
  )
}
