import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, ClipboardList, Copy, Plus, Save, Trash2, X } from 'lucide-react'
import { Badge, Button, Card, Field, Input, Spinner, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { muscleText } from '../lib/labels'
import { listExercises } from '../lib/workouts'
import {
  addSplitExercise, createPlansFromSplit, deleteSplit, forkSplit, getSplit, listSplitExercises, moveSplitExercise,
  removeSplitExercise, setSplitDayKind, updateSplit,
  type SplitExercise, type SplitTemplate,
} from '../lib/splits'

export default function SplitDetail() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const { profile } = useAuth()
  const { t, lang } = useI18n()
  const toast = useToast()
  const [split, setSplit] = useState<SplitTemplate | null>(null)
  const [rows, setRows] = useState<SplitExercise[]>([])
  const [library, setLibrary] = useState<{ id: string; name_en: string; muscle_group: string | null }[]>([])
  const [loading, setLoading] = useState(true)
  const [openAdd, setOpenAdd] = useState<number | null>(null)
  const [pick, setPick] = useState('')
  const [edit, setEdit] = useState(false)
  const [building, setBuilding] = useState(false)

  const isAdmin = profile?.role === 'admin'
  const editable = !!split && (split.owner_id === profile?.id || isAdmin)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await getSplit(slug)
    if (error || !data) { setSplit(null); setLoading(false); return }
    setSplit(data)
    const ex = await listSplitExercises(data.id)
    setRows(ex.data)
    setLoading(false)
  }, [slug])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    listExercises({ limit: 1200 }).then(({ data }) => {
      setLibrary((data ?? []).map((e) => ({ id: e.id, name_en: e.name_en, muscle_group: e.muscle_group ?? null })))
    })
  }, [])

  const byDay = useMemo(() => {
    const m = new Map<number, SplitExercise[]>()
    for (const r of rows) {
      const list = m.get(r.day) ?? []
      list.push(r)
      m.set(r.day, list)
    }
    for (const list of m.values()) list.sort((a, b) => a.position - b.position)
    return m
  }, [rows])

  const name = (s: SplitTemplate) => (lang === 'ar' ? s.name_ar : s.name_en)
  const summary = (s: SplitTemplate) => (lang === 'ar' ? s.summary_ar : s.summary_en)

  const customize = async () => {
    if (!split || !profile) return
    const { data, error } = await forkSplit(split, profile.id)
    if (error || !data) { toast('err', error?.message ?? t('sp.error')); return }
    toast('ok', t('sp.copied'))
    nav(`/app/splits/${data.id}`)
  }

  const toggleDay = async (day: number, kind: 'train' | 'rest') => {
    if (!split) return
    const { error } = await setSplitDayKind(split, day, kind)
    if (error) { toast('err', error.message); return }
    load()
  }

  const addExercise = async (day: number, exerciseId: string) => {
    if (!split) return
    const { error } = await addSplitExercise(split.id, day, exerciseId)
    if (error) { toast('err', error.message); return }
    setOpenAdd(null); setPick(''); load()
  }

  const move = async (row: SplitExercise, dir: -1 | 1) => {
    const { error } = await moveSplitExercise(row, dir)
    if (error) { toast('err', error.message); return }
    load()
  }

  const remove = async (row: SplitExercise) => {
    const { error } = await removeSplitExercise(row.id)
    if (error) { toast('err', error.message); return }
    load()
  }

  const buildPlans = async () => {
    if (!split || !profile) return
    setBuilding(true)
    const { created, error } = await createPlansFromSplit(split, profile.id)
    setBuilding(false)
    if (error) { toast('err', error.message); return }
    if (!created.length) { toast('err', t('sp.toplan.none')); return }
    toast('ok', `${t('sp.toplan.done')} ${created.length}`)
    nav('/app/workouts')
  }

  const saveMeta = async (patch: Partial<SplitTemplate>) => {
    if (!split) return
    const { error } = await updateSplit(split.id, patch)
    if (error) { toast('err', error.message); return }
    toast('ok', t('sp.saved')); load()
  }

  const destroy = async () => {
    if (!split) return
    if (!confirm(t('sp.delete.confirm'))) return
    const { error } = await deleteSplit(split.id)
    if (error) { toast('err', error.message); return }
    nav('/app/exercises')
  }

  if (loading) return <Spinner label={t('common.loading')} />
  if (!split) return <Card className="card-pad"><p className="text-sm text-chrome-muted">{t('sp.missing')}</p></Card>

  const filtered = pick.trim()
    ? library.filter((e) => e.name_en.toLowerCase().includes(pick.trim().toLowerCase())).slice(0, 40)
    : library.slice(0, 40)

  return (
    <div className="space-y-5">
      <button onClick={() => nav('/app/exercises')} className="inline-flex items-center gap-1.5 text-xs text-chrome-faint hover:text-neon">
        <ArrowLeft className="h-3.5 w-3.5" /> {t('sp.back')}
      </button>

      <Card className="card-pad">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="kicker mb-1">{t('sp.title')}</div>
            <h1 className="font-display text-2xl font-700 text-chrome">{name(split)}</h1>
            {summary(split) && <p className="mt-2 max-w-2xl text-sm text-chrome-muted">{summary(split)}</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone={split.is_shared ? 'default' : 'gold'}>{split.is_shared ? t('sp.shared') : t('sp.mine')}</Badge>
              <Badge>{t(`sp.audience.${split.audience}`)}</Badge>
              <Badge>{split.days.filter((d) => d.kind === 'train').length} {t('sp.train.days')}</Badge>
              <Badge>{split.days.filter((d) => d.kind === 'rest').length} {t('sp.rest.days')}</Badge>
              {split.focus.map((m) => <Badge key={m}>{muscleText(m, lang)}</Badge>)}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={buildPlans} loading={building}><ClipboardList className="h-4 w-4" /> {t('sp.toplan')}</Button>
            {split.is_shared && <Button variant="ghost" onClick={customize}><Copy className="h-4 w-4" /> {t('sp.customize')}</Button>}
            {editable && <Button variant="ghost" onClick={() => setEdit((v) => !v)}><Save className="h-4 w-4" /> {t('sp.edit')}</Button>}
            {editable && <Button variant="ghost" onClick={destroy}><Trash2 className="h-4 w-4" /> {t('sp.delete')}</Button>}
            {isAdmin && split.is_shared && (
              <Button variant="ghost" onClick={() => saveMeta({ enabled: !split.enabled })}>
                {split.enabled ? t('sp.disable') : t('sp.enable')}
              </Button>
            )}
          </div>
        </div>

        {edit && editable && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label={t('sp.name.ar')}><Input defaultValue={split.name_ar} onBlur={(e) => saveMeta({ name_ar: e.target.value })} /></Field>
            <Field label={t('sp.name.en')}><Input defaultValue={split.name_en} onBlur={(e) => saveMeta({ name_en: e.target.value })} /></Field>
            <Field label={t('sp.summary.ar')}><Input defaultValue={split.summary_ar ?? ''} onBlur={(e) => saveMeta({ summary_ar: e.target.value })} /></Field>
            <Field label={t('sp.summary.en')}><Input defaultValue={split.summary_en ?? ''} onBlur={(e) => saveMeta({ summary_en: e.target.value })} /></Field>
            <Field label={t('sp.audience.label')}>
              <div className="grid grid-cols-3 gap-2">
                {(['male', 'female', 'all'] as const).map((a) => (
                  <button key={a} onClick={() => saveMeta({ audience: a })}
                    className={`rounded-xl border px-2 py-2 text-xs ${split.audience === a ? 'border-neon/40 bg-neon/10 text-neon' : 'border-white/10 text-chrome-muted'}`}>
                    {t(`sp.audience.${a}`)}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        )}
        {!editable && <p className="mt-3 text-[11px] text-chrome-faint">{t('sp.locked')}</p>}
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        {split.days.map((d) => {
          const items = byDay.get(d.day) ?? []
          const rest = d.kind === 'rest'
          return (
            <Card key={d.day} className="card-pad space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-chrome-faint">{t('sp.day')} {d.day}</div>
                  <h3 className="font-display text-base font-700 text-chrome">{lang === 'ar' ? d.ar : d.en}</h3>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {rest ? <Badge tone="warn">{t('sp.rest')}</Badge> : d.muscles.map((m) => <Badge key={m}>{muscleText(m, lang)}</Badge>)}
                  </div>
                </div>
                {editable && (
                  <button
                    onClick={() => toggleDay(d.day, rest ? 'train' : 'rest')}
                    className="rounded-lg border border-white/10 px-2 py-1 text-[10px] text-chrome-muted hover:text-neon"
                  >
                    {rest ? t('sp.make.train') : t('sp.make.rest')}
                  </button>
                )}
              </div>

              {!rest && (
                <div className="space-y-1.5">
                  {items.length === 0 && <p className="text-xs text-chrome-faint">{t('sp.no.ex')}</p>}
                  {items.map((row, i) => (
                    <div key={row.id} className="flex items-center gap-2 rounded-xl border border-white/[0.06] px-2.5 py-2">
                      <span
                        dir="ltr"
                        style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                        className="min-w-0 flex-1 text-xs leading-snug text-chrome"
                      >
                        {row.exercises?.name_en ?? '—'}
                      </span>
                      <span dir="ltr" className="shrink-0 text-[10px] tabular-nums text-chrome-faint">{row.sets}×{row.reps}</span>
                      {editable && (
                        <>
                          <button onClick={() => move(row, -1)} disabled={i === 0} className="text-chrome-faint hover:text-neon disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                          <button onClick={() => move(row, 1)} disabled={i === items.length - 1} className="text-chrome-faint hover:text-neon disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                          <button onClick={() => remove(row)} className="text-chrome-faint hover:text-red-400"><X className="h-3.5 w-3.5" /></button>
                        </>
                      )}
                    </div>
                  ))}
                  {editable && (
                    openAdd === d.day ? (
                      <div className="space-y-2 rounded-xl border border-neon/20 bg-neon/[0.04] p-2">
                        <Input autoFocus value={pick} onChange={(e) => setPick(e.target.value)} placeholder={t('sp.search.ex')} />
                        <div className="max-h-52 space-y-1 overflow-auto">
                          {filtered.map((e) => (
                            <button key={e.id} onClick={() => addExercise(d.day, e.id)} className="block w-full rounded-lg px-2 py-1.5 text-start text-xs text-chrome hover:bg-white/[0.06]" dir="ltr">
                              {e.name_en}
                            </button>
                          ))}
                        </div>
                        <button onClick={() => { setOpenAdd(null); setPick('') }} className="text-[11px] text-chrome-faint hover:text-chrome">{t('common.cancel')}</button>
                      </div>
                    ) : (
                      <button onClick={() => { setOpenAdd(d.day); setPick('') }} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-chrome-muted hover:text-neon">
                        <Plus className="h-3.5 w-3.5" /> {t('sp.add.ex')}
                      </button>
                    )
                  )}
                </div>
              )}
              {rest && <p className="text-xs text-chrome-muted">{t('sp.rest.note')}</p>}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
