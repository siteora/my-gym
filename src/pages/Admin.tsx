import { useCallback, useEffect, useState } from 'react'
import { Users, Dumbbell, Ticket, Activity, ShieldOff, ShieldCheck, Copy, Plus, Ban, ScrollText, KeyRound, X, Database, AlertTriangle, Clock } from 'lucide-react'
import { Card, Stat, Spinner, SectionTitle, Badge, Button, EmptyState, useToast, Input, Field } from '../components/ui'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { AuditRow, Invitation, Profile } from '../lib/types'
import { addReply, listAllTickets, listReplies, setTicketStatus, type Reply, type Ticket as SupportTicket } from '../lib/support'

type Health = {
  errors_24h: number; errors_total: number; audit_rows: number; migrations: number
  users: number; db_size: string; last_backup_at: string | null; last_backup_size: string | null; backups_ok: number
}

export function AdminOverview() {
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  const [s, setS] = useState({ members: 0, active: 0, workouts: 0, week: 0, invites: 0 })
  const [err, setErr] = useState('')
  const [health, setHealth] = useState<Health | null>(null)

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
      const { data: h } = await supabase.rpc('admin_health')
      if (h) setHealth(h as Health)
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

      {health && (
        <div>
          <SectionTitle title={t('admin.health.title')} kicker={t('admin.health.hint')} />
          <div className="grid gap-4 stagger sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t('admin.health.errors')} value={health.errors_24h}
              icon={<AlertTriangle className="h-4 w-4" />} />
            <Stat label={t('admin.health.backup')} value={health.last_backup_at ? t('admin.health.backup.ok') : t('admin.health.backup.none')}
              icon={<Clock className="h-4 w-4" />} />
            <Stat label={t('admin.health.db')} value={health.db_size} icon={<Database className="h-4 w-4" />} />
            <Stat label={t('admin.health.migrations')} value={health.migrations} icon={<ScrollText className="h-4 w-4" />} />
          </div>
          <p className="mt-3 text-[11px] text-chrome-faint">
            {t('admin.health.lastBackup')} {health.last_backup_at ? new Date(health.last_backup_at).toLocaleString() : t('admin.health.never')}
            {' · '}{t('admin.health.audit')} {health.audit_rows}
            {' · '}{t('admin.health.errorsTotal')} {health.errors_total}
          </p>
        </div>
      )}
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
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(50)
  const [detail, setDetail] = useState<AuditRow | null>(null)
  const [exporting, setExporting] = useState(false)
  const [facets, setFacets] = useState<{ actions: string[]; sections: string[]; entities: string[] }>({ actions: [], sections: [], entities: [] })
  const [f, setF] = useState({ q: '', action: '', section: '', result: '', from: '', to: '' })

  const load = useCallback(async () => {
    setLoading(true); setErr('')
    const { data, error } = await supabase.rpc('audit_search', {
      p_from: f.from ? new Date(f.from + 'T00:00:00').toISOString() : null,
      p_to: f.to ? new Date(f.to + 'T23:59:59').toISOString() : null,
      p_action: f.action || null,
      p_section: f.section || null,
      p_result: f.result || null,
      p_query: f.q || null,
      p_limit: size,
      p_offset: page * size,
    })
    if (error) setErr(error.message)
    const res = (data ?? {}) as { total?: number; rows?: AuditRow[] }
    setRows(res.rows ?? []); setTotal(res.total ?? 0); setLoading(false)
  }, [f, page, size])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    ;(async () => {
      const { data } = await supabase.rpc('audit_facets')
      const d = (data ?? {}) as { actions?: string[]; sections?: string[]; entities?: string[] }
      setFacets({ actions: d.actions ?? [], sections: d.sections ?? [], entities: d.entities ?? [] })
    })()
  }, [])

  const pages = Math.max(1, Math.ceil(total / size))
  const clear = () => { setF({ q: '', action: '', section: '', result: '', from: '', to: '' }); setPage(0) }

  async function exportCsv() {
    setExporting(true)
    try {
      const all: AuditRow[] = []
      let offset = 0
      for (let i = 0; i < 25 && all.length < 5000; i++) {
        const { data, error } = await supabase.rpc('audit_search', {
          p_from: f.from ? new Date(f.from + 'T00:00:00').toISOString() : null,
          p_to: f.to ? new Date(f.to + 'T23:59:59').toISOString() : null,
          p_action: f.action || null,
          p_section: f.section || null,
          p_result: f.result || null,
          p_query: f.q || null,
          p_limit: 200,
          p_offset: offset,
        })
        if (error) { setErr(error.message); break }
        const got = ((data ?? {}) as { rows?: AuditRow[] }).rows ?? []
        all.push(...got); offset += 200
        if (got.length < 200) break
      }
      const head = ['created_at', 'actor_role', 'actor_id', 'action', 'section', 'entity_type', 'entity_id', 'result', 'description']
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
      const csv = [head.join(','), ...all.map((r) => head.map((h) => esc((r as unknown as Record<string, unknown>)[h])).join(','))].join('\n')
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `mygym-audit-${new Date().toISOString().slice(0, 10)}.csv`
      a.click(); URL.revokeObjectURL(a.href)
    } finally { setExporting(false) }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('admin.title')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{t('nav.audit')}</h1>
          <p className="mt-1 text-sm text-chrome-muted">{t('admin.audit.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={load} loading={loading}>{t('admin.audit.refresh')}</Button>
          <Button variant="ghost" onClick={exportCsv} loading={exporting}>{t('admin.audit.export')}</Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('common.search')}>
            <Input value={f.q} onChange={(e) => { setPage(0); setF({ ...f, q: e.target.value }) }} placeholder={t('admin.audit.searchPh')} />
          </Field>
          <Field label={t('admin.audit.action')}>
            <select className="input" value={f.action} onChange={(e) => { setPage(0); setF({ ...f, action: e.target.value }) }}>
              <option value="">{t('admin.audit.all')}</option>
              {facets.actions.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </Field>
          <Field label={t('admin.audit.result')}>
            <select className="input" value={f.result} onChange={(e) => { setPage(0); setF({ ...f, result: e.target.value }) }}>
              <option value="">{t('admin.audit.all')}</option>
              <option value="ok">{t('admin.audit.ok')}</option>
              <option value="failure">{t('admin.audit.failure')}</option>
            </select>
          </Field>
          <Field label={t('admin.audit.section')}>
            <select className="input" value={f.section} onChange={(e) => { setPage(0); setF({ ...f, section: e.target.value }) }}>
              <option value="">{t('admin.audit.all')}</option>
              {facets.sections.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </Field>
          <Field label={t('admin.audit.from')}>
            <Input type="date" value={f.from} onChange={(e) => { setPage(0); setF({ ...f, from: e.target.value }) }} />
          </Field>
          <Field label={t('admin.audit.to')}>
            <Input type="date" value={f.to} onChange={(e) => { setPage(0); setF({ ...f, to: e.target.value }) }} />
          </Field>
          <div className="flex items-end gap-2">
            <Button variant="ghost" onClick={clear}>{t('admin.audit.clear')}</Button>
          </div>
          <div className="flex items-end justify-end text-xs text-chrome-muted">
            {total.toLocaleString()} {t('admin.audit.rows')}
          </div>
        </div>
      </Card>

      {err && <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-xs text-red-200">{err}</div>}

      <Card className="overflow-hidden">
        {loading ? <div className="p-6"><Spinner label={t('common.loading')} /></div> : rows.length === 0 ? (
          <div className="p-6"><EmptyState title={t('admin.audit.empty')} icon={<ScrollText className="h-5 w-5" />} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-sm sm:min-w-[720px]">
              <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-[0.14em] text-chrome-faint">
                <tr>
                  <th className="px-4 py-3 text-start">{t('common.date')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.audit.actor')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.audit.action')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.audit.entity')}</th>
                  <th className="px-4 py-3 text-start">{t('admin.audit.result')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((r) => (
                  <tr key={r.id} onClick={() => setDetail(r)} className="cursor-pointer hover:bg-white/[0.03]">
                    <td data-label={t('common.date')} className="px-4 py-3 text-xs text-chrome-faint sm:whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                    <td data-label={t('admin.audit.actor')} className="px-4 py-3 text-xs text-chrome-muted">{r.actor_role || '—'}</td>
                    <td data-label={t('admin.audit.action')} className="break-all px-4 py-3 font-mono text-[11px] text-neon/90">{r.action}</td>
                    <td data-label={t('admin.audit.entity')} className="px-4 py-3 text-xs text-chrome-muted">{r.entity_type}{r.entity_id ? ` · ${r.entity_id.slice(0, 8)}` : ''}</td>
                    <td data-label={t('admin.audit.result')} className="px-4 py-3 text-xs">
                      <Badge tone={r.result === 'failure' ? 'bad' : 'good'}>{r.result === 'failure' ? t('admin.audit.failure') : t('admin.audit.ok')}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-chrome-muted">
        <div className="flex items-center gap-2">
          <span>{t('admin.audit.pageSize')}</span>
          <select className="input !w-20 !py-1" value={size} onChange={(e) => { setPage(0); setSize(Number(e.target.value)) }}>
            {[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>{t('admin.audit.prev')}</Button>
          <span>{page + 1} / {pages}</span>
          <Button variant="ghost" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page + 1 >= pages}>{t('admin.audit.next')}</Button>
        </div>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setDetail(null)}>
          <div className="glass w-full max-w-lg p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <div className="kicker mb-1">{t('admin.audit.detail')}</div>
                <div className="break-all font-mono text-sm text-neon">{detail.action}</div>
              </div>
              <button onClick={() => setDetail(null)} className="text-chrome-faint hover:text-chrome"><X className="h-4 w-4" /></button>
            </div>
            <dl className="space-y-2 text-xs">
              {([
                ['id', detail.id],
                [t('common.date'), new Date(detail.created_at).toLocaleString()],
                [t('admin.audit.actor'), `${detail.actor_role || '—'}${detail.actor_id ? ' · ' + detail.actor_id : ''}`],
                [t('admin.audit.entity'), `${detail.entity_type || '—'}${detail.entity_id ? ' · ' + detail.entity_id : ''}`],
                [t('admin.audit.result'), detail.result || 'ok'],
                ['description', detail.description || '—'],
                ['section', detail.section || '—'],
                ['correlation_id', detail.correlation_id || '—'],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className="flex gap-3 border-b border-white/5 pb-2">
                  <dt className="w-28 shrink-0 text-chrome-faint">{k}</dt>
                  <dd className="break-all text-chrome-muted">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3">
              <div className="mb-1 text-[11px] uppercase tracking-[0.14em] text-chrome-faint">{t('admin.audit.changes')}</div>
              <pre className="max-h-52 overflow-auto rounded-xl bg-black/40 p-3 text-[11px] text-chrome-muted">{JSON.stringify(detail.changed_fields ?? {}, null, 2)}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


export function AdminSupport() {
  const { t } = useI18n()
  const toast = useToast()
  const [rows, setRows] = useState<SupportTicket[]>([])
  const [filter, setFilter] = useState<string>('open')
  const [open, setOpen] = useState<SupportTicket | null>(null)
  const [replies, setReplies] = useState<Reply[]>([])
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const { profile } = useAuth()

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await listAllTickets()
    if (error) toast('err', error.message)
    setRows(data); setLoading(false)
  }, [toast])
  useEffect(() => { void load() }, [load])

  async function openTicket(tk: SupportTicket) {
    setOpen(tk)
    const { data } = await listReplies(tk.id)
    setReplies(data)
  }

  async function send() {
    if (!open || !profile || !body.trim()) return
    setBusy(true)
    const { error } = await addReply(open.id, profile.id, body.trim(), true)
    setBusy(false)
    if (error) { toast('err', error.message); return }
    setBody('')
    const { data } = await listReplies(open.id)
    setReplies(data)
    await load()
  }

  async function changeStatus(status: SupportTicket['status']) {
    if (!open) return
    const { error } = await setTicketStatus(open.id, status)
    if (error) { toast('err', error.message); return }
    toast('ok', t('common.saved'))
    setOpen({ ...open, status })
    await load()
  }

  const shown = filter === 'all' ? rows : rows.filter((r) => r.status === filter)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('admin.title')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{t('nav.support')}</h1>
          <p className="mt-1 text-sm text-chrome-muted">{t('admin.support.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <select className="input !w-auto !py-1.5 text-xs" value={filter} onChange={(e) => setFilter(e.target.value)}>
            {['open', 'in_progress', 'resolved', 'closed', 'all'].map((s) => (
              <option key={s} value={s}>{s === 'all' ? t('admin.audit.all') : t(`sup.status.${s}`)}</option>
            ))}
          </select>
          <Button variant="ghost" onClick={load} loading={loading}>{t('admin.audit.refresh')}</Button>
        </div>
      </div>

      {loading ? <Spinner label={t('common.loading')} /> : shown.length === 0 ? (
        <Card><div className="p-6"><EmptyState title={t('admin.support.empty')} icon={<Ticket className="h-5 w-5" />} /></div></Card>
      ) : (
        <div className="space-y-2">
          {shown.map((tk) => (
            <button key={tk.id} onClick={() => openTicket(tk)} className="glass glass-hover flex w-full items-center justify-between gap-3 px-4 py-3 text-start">
              <span className="min-w-0">
                <span className="block truncate text-sm text-chrome">{tk.subject}</span>
                <span className="block text-[11px] text-chrome-faint">{new Date(tk.updated_at).toLocaleString()} · {tk.priority}</span>
              </span>
              <Badge tone={tk.status === 'open' ? 'warn' : tk.status === 'in_progress' ? 'gold' : 'good'}>{t(`sup.status.${tk.status}`)}</Badge>
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setOpen(null)}>
          <div className="glass max-h-[85vh] w-full max-w-lg overflow-auto p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <div className="kicker mb-1">{t('admin.support.ticket')}</div>
                <h2 className="font-display text-base font-700 text-chrome">{open.subject}</h2>
              </div>
              <button onClick={() => setOpen(null)} className="text-chrome-faint hover:text-chrome"><X className="h-4 w-4" /></button>
            </div>
            <p className="whitespace-pre-wrap rounded-xl border border-white/10 bg-white/[0.02] p-3 text-sm text-chrome-muted">{open.message}</p>
            <div className="mt-3 space-y-2">
              {replies.map((r) => (
                <div key={r.id} className={`rounded-xl border px-3 py-2 text-xs ${r.is_admin ? 'border-neon/25 bg-neon/[0.06] text-chrome' : 'border-white/10 text-chrome-muted'}`}>
                  <div className="mb-1 text-[10px] uppercase tracking-[0.12em] text-chrome-faint">{r.is_admin ? t('sup.team') : t('sup.member')}</div>
                  <p className="whitespace-pre-wrap">{r.body}</p>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <Field label={t('sup.reply')}>
                <textarea className="input min-h-[80px]" value={body} onChange={(e) => setBody(e.target.value)} />
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button onClick={send} loading={busy} disabled={!body.trim()}>{t('sup.send')}</Button>
              {(['in_progress', 'resolved', 'closed'] as const).map((s) => (
                <Button key={s} variant="ghost" onClick={() => changeStatus(s)}>{t(`sup.status.${s}`)}</Button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
