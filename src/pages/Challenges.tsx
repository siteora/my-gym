import { useCallback, useEffect, useState } from 'react'
import { Target, Plus, Check, Trash2 } from 'lucide-react'
import { Card, Button, Field, Input, EmptyState, Spinner, Badge, useToast } from '../components/ui'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

type Challenge = {
  id: string; title: string; goal_type: string; target_value: number; current_value: number
  start_date: string; end_date: string | null; status: string; created_at: string
}

const GOALS = ['sessions', 'volume', 'water', 'consistency', 'custom'] as const

export default function Challenges() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<Challenge[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ title: '', goal_type: 'sessions' as string, target_value: '10', end_date: '' })

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('my_challenges')
    if (error) toast('err', error.message)
    setRows((data ?? []) as Challenge[])
    setLoading(false)
  }, [toast])

  useEffect(() => { void load() }, [load])

  async function create() {
    if (!profile) return
    if (form.title.trim().length < 3 || !Number(form.target_value)) { toast('err', t('ch.required')); return }
    setBusy(true)
    const { error } = await supabase.from('personal_challenges').insert({
      owner_id: profile.id,
      title: form.title.trim(),
      goal_type: form.goal_type,
      target_value: Number(form.target_value),
      current_value: 0,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: form.end_date || null,
      status: 'active',
    })
    setBusy(false)
    if (error) { toast('err', error.message); return }
    setOpen(false); setForm({ title: '', goal_type: 'sessions', target_value: '10', end_date: '' })
    toast('ok', t('common.saved'))
    await load()
  }

  async function complete(id: string) {
    const { error } = await supabase.from('personal_challenges').update({ status: 'completed' }).eq('id', id)
    if (error) { toast('err', error.message); return }
    await load()
  }

  async function remove(id: string) {
    const { error } = await supabase.from('personal_challenges').delete().eq('id', id)
    if (error) { toast('err', error.message); return }
    await load()
  }

  async function bumpCustom(c: Challenge, value: number) {
    const { error } = await supabase.rpc('set_challenge_progress', { p_id: c.id, p_value: value })
    if (error) { toast('err', error.message); return }
    await load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('nav.challenges')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{t('ch.title')}</h1>
          <p className="mt-1 text-sm text-chrome-muted">{t('ch.subtitle')}</p>
        </div>
        <Button onClick={() => setOpen((v) => !v)}><Plus className="h-4 w-4" /> {t('ch.new')}</Button>
      </div>

      {open && (
        <Card className="card-pad space-y-3">
          <Field label={t('ch.titleField')}><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label={t('ch.goal')}>
            <select className="input" value={form.goal_type} onChange={(e) => setForm({ ...form, goal_type: e.target.value })}>
              {GOALS.map((g) => <option key={g} value={g}>{t(`ch.goal.${g}`)}</option>)}
            </select>
          </Field>
          <Field label={t('ch.target')}><Input type="number" min={1} value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })} /></Field>
          <Field label={t('ch.end')}><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={create} loading={busy}>{t('common.save')}</Button>
          </div>
        </Card>
      )}

      {loading ? <Spinner label={t('common.loading')} /> : rows.length === 0 ? (
        <EmptyState title={t('ch.empty')} body={t('ch.emptyBody')} icon={<Target className="h-5 w-5" />} />
      ) : (
        <div className="space-y-2">
          {rows.map((c) => {
            const pct = Math.min(100, Math.round((Number(c.current_value) / Math.max(Number(c.target_value), 1)) * 100))
            return (
              <Card key={c.id} className="card-pad">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-chrome">{c.title}</div>
                    <div className="mt-0.5 text-[11px] text-chrome-faint">
                      {t(`ch.goal.${c.goal_type}`)} · {Math.round(Number(c.current_value))} / {Math.round(Number(c.target_value))}
                      {c.end_date ? ` · ${t('ch.until')} ${c.end_date}` : ''}
                    </div>
                  </div>
                  <Badge tone={c.status === 'completed' ? 'good' : 'default'}>{t(`ch.status.${c.status}`)}</Badge>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full ${pct >= 100 ? 'bg-gold' : 'bg-neon'}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] text-chrome-faint">{pct}%</span>
                  <span className="flex items-center gap-2">
                    {c.goal_type === 'custom' && c.status === 'active' && (
                      <button onClick={() => bumpCustom(c, Number(c.current_value) + 1)} className="text-[11px] text-neon/80 hover:text-neon">+1</button>
                    )}
                    {c.status === 'active' && (
                      <button onClick={() => complete(c.id)} className="text-[11px] text-chrome-muted hover:text-neon"><Check className="inline h-3.5 w-3.5" /> {t('ch.markDone')}</button>
                    )}
                    <button onClick={() => remove(c.id)} className="text-chrome-faint hover:text-red-300" aria-label={t('common.delete')}><Trash2 className="h-3.5 w-3.5" /></button>
                  </span>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
