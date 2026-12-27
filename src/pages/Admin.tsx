import { useCallback, useEffect, useState } from 'react'
import { Users, Dumbbell, Ticket, Activity, ShieldOff, ShieldCheck, Copy, Plus, Ban, ScrollText, KeyRound, X } from 'lucide-react'
import { Card, Stat, Spinner, SectionTitle, Badge, Button, EmptyState, useToast, Input, Field } from '../components/ui'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import type { AuditRow, Invitation, Profile } from '../lib/types'

export function AdminOverview() {
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  const [s, setS] = useState({ members: 0, active: 0, workouts: 0, week: 0, invites: 0 })
  const [err, setErr] = useState('')

  useEffect(() => {
    ;(async () => {
      const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - 7)
      const [members, active, workouts, week, invites] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'member'),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'member').eq('status', 'active'),
        supabase.from('workout_sessions').select('id', { count: 'exact', head: true }).eq('status', 'completed'),
        supabase.from('workout_sessions').select('id', { count: 'exact', head: true }).eq('status', 'completed').gte('started_at', weekStart.toISOString()),
        supabase.from('invitations').select('id', { count: 'exact', head: true }).is('revoked_at', null).gt('expires_at', new Date().toISOString()),
      ])
      const e = members.error || active.error || workouts.error || week.error || invites.error
      if (e) setErr(e.message)
      setS({ members: members.count ?? 0, active: active.count ?? 0, workouts: workouts.count ?? 0, week: week.count ?? 0, invites: invites.count ?? 0 })
      setLoading(false)
    })()
  }, [])

  if (loading) return <Spinner label={t('common.loading')} />

  return (
    <div className="space-y-6">
      <div>
        <div className="kicker mb-1">{t('admin.title')}</div>
        <h1 className="font-display text-2xl font-700 text-chrome">{t('nav.overview')}</h1>
        <p className="mt-1 text-sm text-chrome-muted">{t('admin.overview.subtitle')}</p>
      </div>
      {err && <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-xs text-red-200">{err}</div>}
      <div className="grid gap-4 stagger sm:grid-cols-2 lg:grid-cols-5">
        <Stat label={t('admin.stat.members')} value={s.members} icon={<Users className="h-4 w-4" />} />
        <Stat label={t('admin.stat.active')} value={s.active} icon={<Activity className="h-4 w-4" />} />
        <Stat label={t('admin.stat.workouts')} value={s.workouts} icon={<Dumbbell className="h-4 w-4" />} />
        <Stat label={t('admin.stat.week')} value={s.week} icon={<Activity className="h-4 w-4" />} />
        <Stat label={t('admin.stat.invites')} value={s.invites} icon={<Ticket className="h-4 w-4" />} />
      </div>
    </div>
  )
}

export function AdminMembers() {
  const { t } = useI18n()
  const toast = useToast()
  const [rows, setRows] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [pwFor, setPwFor] = useState<Profile | null>(null)
  const [pwValue, setPwValue] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwErr, setPwErr] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    if (error) toast('err', error.message)
    setRows((data as Profile[]) ?? [])
    setLoading(false)
  }, [toast])

  useEffect(() => { load() }, [load])

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.rpc('admin_set_member_status', { p_user: id, p_status: status })
    if (error) { toast('err', error.message); return }
    toast('ok', t('common.saved')); load()
  }

  const resetMfa = async (id: string) => {
    if (!confirm('Reset 2FA for this member?')) return
    const { error } = await supabase.rpc('admin_reset_mfa', { p_user: id })
    if (error) { toast('err', error.message); return }
    toast('ok', '2FA reset'); load()
  }

  const openPassword = (p: Profile) => { setPwFor(p); setPwValue(''); setPwErr('') }

  const savePassword = async () => {
    if (!pwFor) return
    if (pwValue.length < 10) { setPwErr(t('admin.members.password.short')); return }
    setPwBusy(true); setPwErr('')
    const { error } = await supabase.rpc('admin_set_member_password', { p_user: pwFor.id, p_password: pwValue })
    setPwBusy(false)
    if (error) { setPwErr(error.message); return }
    toast('ok', t('admin.members.password.done'))
    setPwFor(null); setPwValue('')
  }

  if (loading) return <Spinner label={t('common.loading')} />

  return (
    <div className="space-y-6">
      <div>
        <div className="kicker mb-1">{t('admin.title')}</div>
        <h1 className="font-display text-2xl font-700 text-chrome">{t('nav.members')}</h1>
        <p className="mt-1 text-sm text-chrome-muted">{t('admin.members.subtitle')}</p>
      </div>
      <Card className="overflow-hidden">
        {rows.length === 0 ? <div className="p-6"><EmptyState title={t('admin.members.empty')} /></div> : (
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-sm sm:min-w-[680px]">
              <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-[0.14em] text-chrome-faint">
                <tr>
                  <th className="px-4 py-3 text-start">{t('common.name')}</th>
                  <th className="px-4 py-3 text-start">{t('common.email')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.members.role')}</th>
                  <th className="px-4 py-3 text-start">{t('common.status')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.members.joined')}</th>
                  <th className="px-4 py-3 text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((p) => (
                  <tr key={p.id} className="text-chrome-muted">
                    <td data-label={t('common.name')} className="px-4 py-3 text-chrome">{p.full_name || '—'}</td>
                    <td data-label={t('common.email')} className="px-4 py-3 text-xs">{p.email}</td>
                    <td data-label={t('admin.members.role')} className="px-4 py-3"><Badge tone={p.role === 'admin' ? 'good' : 'default'}>{p.role}</Badge></td>
                    <td data-label={t('common.status')} className="px-4 py-3">
                      <Badge tone={p.status === 'active' ? 'good' : p.status === 'suspended' ? 'warn' : 'bad'}>{p.status}</Badge>
                    </td>
                    <td data-label={t('admin.members.joined')} className="px-4 py-3 text-xs">{new Date(p.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {p.role !== 'admin' && (p.status === 'active'
                          ? <button onClick={() => setStatus(p.id, 'suspended')} className="btn-ghost btn-sm"><Ban className="h-3 w-3" /> {t('admin.members.suspend')}</button>
                          : <button onClick={() => setStatus(p.id, 'active')} className="btn-ghost btn-sm"><ShieldCheck className="h-3 w-3" /> {t('admin.members.activate')}</button>)}
                        <button onClick={() => openPassword(p)} className="btn-ghost btn-sm"><KeyRound className="h-3 w-3" /> {t('admin.members.password')}</button>
                        <button onClick={() => resetMfa(p.id)} className="btn-ghost btn-sm"><ShieldOff className="h-3 w-3" /> 2FA</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {pwFor && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setPwFor(null)}>
          <div className="w-full max-w-md rounded-t-2xl border border-white/10 bg-ink-900 p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="kicker mb-1">{t('admin.members.password.title')}</div>
                <p className="text-sm text-chrome">{pwFor.full_name || pwFor.email}</p>
              </div>
              <button onClick={() => setPwFor(null)} className="btn-ghost btn-sm" aria-label={t('common.cancel')}><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-chrome-faint">{t('admin.members.password.body')}</p>
            <div className="mt-4">
              <Field label={t('admin.members.password.new')} htmlFor="adminpw">
                <Input id="adminpw" type="text" autoComplete="new-password" value={pwValue} onChange={(e) => setPwValue(e.target.value)} />
              </Field>
            </div>
            {pwErr && <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200">{pwErr}</div>}
            <div className="mt-4 flex gap-2">
              <Button className="flex-1" onClick={savePassword} loading={pwBusy} disabled={pwValue.length < 10}>{t('admin.members.password.save')}</Button>
              <Button variant="ghost" className="flex-1" onClick={() => setPwFor(null)}>{t('common.cancel')}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function AdminInvitations() {
  const { t } = useI18n()
  const toast = useToast()
  const [rows, setRows] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.from('invitations').select('*').order('created_at', { ascending: false })
    if (error) toast('err', error.message)
    setRows((data as Invitation[]) ?? [])
    setLoading(false)
  }, [toast])

  useEffect(() => { load() }, [load])

  const create = async () => {
    setBusy(true)
    const { error } = await supabase.rpc('admin_create_invitation', { p_note: note || null, p_days: 7, p_max_uses: null })
    setBusy(false)
    if (error) { toast('err', error.message); return }
    setNote(''); toast('ok', t('common.saved')); load()
  }

  const link = (code: string) => `${window.location.origin}/#/register?invite=${code}`

  const revoke = async (id: string) => {
    const { error } = await supabase.rpc('admin_revoke_invitation', { p_id: id })
    if (error) { toast('err', error.message); return }
    load()
  }

  if (loading) return <Spinner label={t('common.loading')} />

  return (
    <div className="space-y-6">
      <div>
        <div className="kicker mb-1">{t('admin.title')}</div>
        <h1 className="font-display text-2xl font-700 text-chrome">{t('nav.invitations')}</h1>
        <p className="mt-1 text-sm text-chrome-muted">{t('admin.invitations.subtitle')}</p>
      </div>

      <Card className="card-pad">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label={t('admin.invitations.note')} htmlFor="invnote">
              <Input id="invnote" value={note} onChange={(e) => setNote(e.target.value)} placeholder="—" />
            </Field>
          </div>
          <Button onClick={create} loading={busy}><Plus className="h-4 w-4" /> {t('admin.invitations.create')}</Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {rows.length === 0 ? <div className="p-6"><EmptyState title={t('admin.invitations.empty')} icon={<Ticket className="h-5 w-5" />} /></div> : (
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-sm sm:min-w-[640px]">
              <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-[0.14em] text-chrome-faint">
                <tr>
                  <th className="px-4 py-3 text-start">{t('admin.invitations.link')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.invitations.uses')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.invitations.expires')}</th>
                  <th className="px-4 py-3 text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((r) => {
                  const expired = new Date(r.expires_at) < new Date()
                  const dead = expired || Boolean(r.revoked_at)
                  return (
                    <tr key={r.id} className={dead ? 'opacity-50' : ''}>
                      <td data-label={t('admin.invitations.link')} className="px-4 py-3">
                        <div className="font-mono text-xs text-chrome">{r.code}</div>
                        <div className="text-[10px] text-chrome-faint">{r.note || '—'}</div>
                      </td>
                      <td data-label={t('admin.invitations.uses')} className="px-4 py-3 text-xs">{r.use_count}{r.max_uses ? ` / ${r.max_uses}` : ''}</td>
                      <td data-label={t('admin.invitations.expires')} className="px-4 py-3 text-xs">{new Date(r.expires_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button onClick={async () => { await navigator.clipboard.writeText(link(r.code)); toast('ok', t('admin.invitations.copied')) }}
                            className="btn-ghost btn-sm"><Copy className="h-3 w-3" /></button>
                          {!dead && <button onClick={() => revoke(r.id)} className="btn-ghost btn-sm">{t('admin.invitations.revoke')}</button>}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

export function AdminAudit() {
  const { t } = useI18n()
  const [rows, setRows] = useState<AuditRow[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    ;(async () => {
      const { data, error } = await supabase.from('audit_logs')
        .select('*, profiles(full_name,email)').order('created_at', { ascending: false }).limit(100)
      if (error) setErr(error.message)
      setRows((data as unknown as AuditRow[]) ?? [])
      setLoading(false)
    })()
  }, [])

  if (loading) return <Spinner label={t('common.loading')} />

  return (
    <div className="space-y-6">
      <div>
        <div className="kicker mb-1">{t('admin.title')}</div>
        <h1 className="font-display text-2xl font-700 text-chrome">{t('nav.audit')}</h1>
        <p className="mt-1 text-sm text-chrome-muted">{t('admin.audit.subtitle')}</p>
      </div>
      {err && <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-xs text-red-200">{err}</div>}
      <Card className="overflow-hidden">
        {rows.length === 0 ? <div className="p-6"><EmptyState title={t('admin.audit.empty')} icon={<ScrollText className="h-5 w-5" />} /></div> : (
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-sm sm:min-w-[640px]">
              <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-[0.14em] text-chrome-faint">
                <tr>
                  <th className="px-4 py-3 text-start">{t('common.date')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.audit.actor')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.audit.action')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.audit.entity')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label={t('common.date')} className="px-4 py-3 text-xs text-chrome-faint sm:whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                    <td data-label={t('admin.audit.actor')} className="px-4 py-3 text-xs text-chrome-muted">{r.profiles?.full_name || r.profiles?.email || r.actor_role || '—'}</td>
                    <td data-label={t('admin.audit.action')} className="break-all px-4 py-3 font-mono text-[11px] text-neon/90">{r.action}</td>
                    <td data-label={t('admin.audit.entity')} className="px-4 py-3 text-xs text-chrome-muted">{r.entity_type}{r.entity_id ? ` · ${r.entity_id.slice(0, 8)}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
