import { useCallback, useEffect, useState } from 'react'
import { Download, BarChart3 } from 'lucide-react'
import { Card, Stat, Button, Field, Input, Spinner, EmptyState, useToast } from '../components/ui'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'

type Week = { week: string; count: number; volume?: number }
type Report = {
  range: { from: string; to: string }
  totals: {
    members: number; active_members: number; new_members: number; sessions: number
    volume_kg: number; invitations_used: number; support_open: number
  }
  registrations_weekly: Week[]
  sessions_weekly: Week[]
}

const iso = (d: Date) => d.toISOString().slice(0, 10)
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d) }

export default function AdminReports() {
  const { t } = useI18n()
  const toast = useToast()
  const [from, setFrom] = useState(daysAgo(90))
  const [to, setTo] = useState(iso(new Date()))
  const [data, setData] = useState<Report | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const { data: res, error } = await supabase.rpc('admin_reports', { p_from: from, p_to: to })
    if (error) toast('err', error.message)
    setData((res ?? null) as Report | null)
    setLoading(false)
  }, [from, to, toast])

  useEffect(() => { void load() }, [load])

  function exportCsv() {
    if (!data) return
    const rows: string[][] = [['week', 'registrations', 'sessions', 'volume_kg']]
    const weeks = new Set([...data.registrations_weekly.map((w) => w.week), ...data.sessions_weekly.map((w) => w.week)])
    for (const w of [...weeks].sort()) {
      const reg = data.registrations_weekly.find((x) => x.week === w)?.count ?? 0
      const ses = data.sessions_weekly.find((x) => x.week === w)
      rows.push([w, String(reg), String(ses?.count ?? 0), String(Math.round(ses?.volume ?? 0))])
    }
    rows.push([])
    rows.push(['metric', 'value'])
    for (const [k, v] of Object.entries(data.totals)) rows.push([k, String(v)])
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `mygym-report-${from}_${to}.csv`
    a.click(); URL.revokeObjectURL(a.href)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('admin.title')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{t('rep.title')}</h1>
          <p className="mt-1 text-sm text-chrome-muted">{t('rep.subtitle')}</p>
        </div>
        <Button variant="ghost" onClick={exportCsv} disabled={!data}><Download className="h-4 w-4" /> {t('admin.audit.export')}</Button>
      </div>

      <Card className="card-pad">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t('admin.audit.from')}><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label={t('admin.audit.to')}><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <div className="flex items-end"><Button onClick={load} loading={loading}>{t('admin.audit.refresh')}</Button></div>
        </div>
      </Card>

      {loading ? <Spinner label={t('common.loading')} /> : !data ? (
        <EmptyState title={t('rep.empty')} icon={<BarChart3 className="h-5 w-5" />} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <Stat label={t('rep.members')} value={data.totals.members} />
            <Stat label={t('rep.active')} value={data.totals.active_members} />
            <Stat label={t('rep.newMembers')} value={data.totals.new_members} />
            <Stat label={t('rep.sessions')} value={data.totals.sessions} />
            <Stat label={t('rep.volume')} value={`${Math.round(Number(data.totals.volume_kg)).toLocaleString()} kg`} tone="gold" />
            <Stat label={t('rep.invites')} value={data.totals.invitations_used} />
            <Stat label={t('rep.support')} value={data.totals.support_open} />
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-white/[0.08] px-4 py-3 text-xs font-semibold text-chrome">{t('rep.weekly')}</div>
            <div className="overflow-x-auto">
              <table className="admin-table w-full text-sm sm:min-w-[520px]">
                <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-[0.14em] text-chrome-faint">
                  <tr>
                    <th className="px-4 py-3 text-start">{t('rep.week')}</th>
                    <th className="px-4 py-3 text-start">{t('rep.registrations')}</th>
                    <th className="px-4 py-3 text-start">{t('rep.sessions')}</th>
                    <th className="px-4 py-3 text-start">{t('rep.volume')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(() => {
                    const weeks = new Set([...data.registrations_weekly.map((w) => w.week), ...data.sessions_weekly.map((w) => w.week)])
                    return [...weeks].sort().reverse().map((w) => {
                      const reg = data.registrations_weekly.find((x) => x.week === w)?.count ?? 0
                      const ses = data.sessions_weekly.find((x) => x.week === w)
                      return (
                        <tr key={w}>
                          <td data-label={t('rep.week')} className="px-4 py-3 text-xs text-chrome-faint">{w}</td>
                          <td data-label={t('rep.registrations')} className="px-4 py-3 text-xs text-chrome-muted">{reg}</td>
                          <td data-label={t('rep.sessions')} className="px-4 py-3 text-xs text-chrome-muted">{ses?.count ?? 0}</td>
                          <td data-label={t('rep.volume')} className="px-4 py-3 text-xs text-chrome-muted">{Math.round(Number(ses?.volume ?? 0)).toLocaleString()}</td>
                        </tr>
                      )
                    })
                  })()}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
