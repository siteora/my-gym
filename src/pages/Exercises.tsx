import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, Plus, X, Youtube, Trash2, Pencil, Lock, Heart, Dumbbell, Info } from 'lucide-react'
import { Card, Button, Input, Field, Spinner, EmptyState, Badge, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { equipmentText, muscleText } from '../lib/labels'
import SplitsSection from '../components/SplitsSection'
import {
  listExercises, getExercise, listCategories, listFavoriteIds, toggleFavorite,
  saveExercise, deleteExercise,
  type Exercise, type ExerciseCategory,
} from '../lib/workouts'

const EQUIPMENT = [
  'barbell', 'dumbbell', 'cable', 'machine', 'kettlebell', 'bodyweight', 'resistance_band',
  'ez_bar', 'smith_machine', 'pull_up_bar', 'flat_bench', 'leg_press', 'stability_ball',
  'suspension_trainer', 'rings', 'plates', 'dip_station', 'loop_band', 'bosu_ball', 'leg_curl',
]
const DIFFICULTIES = ['beginner', 'intermediate', 'advanced']

const pretty = (slug?: string | null) => (slug ? slug.replace(/^[a-z]+\./, '').replace(/[_.]+/g, ' ') : '')

// Library sections, in the order a person trains. Every exercise lands in exactly one.
const GROUPS: { key: string; ar: string; en: string }[] = [
  { key: 'chest', ar: 'الصدر', en: 'Chest' },
  { key: 'back', ar: 'الظهر', en: 'Back' },
  { key: 'shoulders', ar: 'الأكتاف', en: 'Shoulders' },
  { key: 'legs', ar: 'الأرجل', en: 'Legs' },
  { key: 'arms', ar: 'الذراعين', en: 'Arms' },
  { key: 'abs', ar: 'البطن', en: 'Core' },
  { key: 'glutes', ar: 'المؤخرة', en: 'Glutes' },
  { key: 'full_body', ar: 'الجسم كامل', en: 'Full body' },
  { key: 'cardio', ar: 'الكارديو', en: 'Cardio' },
  { key: 'stretching', ar: 'الإطالة', en: 'Stretching' },
]
// The library's muscle_group values roll up into the sections above, so biceps,
// triceps and forearms all sit under Arms and nothing falls into a stray bucket.
const SECTION_OF: Record<string, string> = {
  biceps: 'arms',
  triceps: 'arms',
  forearms: 'arms',
}
const GROUP_AR: Record<string, string> = Object.fromEntries(GROUPS.map((g) => [g.key, g.ar]))
const GROUP_EN: Record<string, string> = Object.fromEntries(GROUPS.map((g) => [g.key, g.en]))

export default function Exercises() {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<Exercise[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [cats, setCats] = useState<ExerciseCategory[]>([])
  const [favs, setFavs] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [equipment, setEquipment] = useState('all')
  const [difficulty, setDifficulty] = useState('all')
  const [onlyFavs, setOnlyFavs] = useState(false)
  const [open, setOpen] = useState<Exercise | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [editing, setEditing] = useState<Partial<Exercise> | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    listCategories().then(({ data }) => setCats(data))
  }, [])

  useEffect(() => {
    if (profile) listFavoriteIds(profile.id).then(({ data }) => setFavs(data))
  }, [profile])

  // The library holds ~900 exercises; one page at a time keeps the first paint cheap.
  const PAGE = 40
  const load = useCallback(async () => {
    setLoading(true)
    const { data, error, count } = await listExercises({
      search, category, equipment, difficulty, favorites: onlyFavs, userId: profile?.id, limit: PAGE, offset: 0,
    })
    if (error) toast('err', error.message)
    setRows(data)
    setTotal(count ?? data.length)
    setLoading(false)
  }, [search, category, equipment, difficulty, onlyFavs, profile?.id, toast])

  const loadMore = async () => {
    setLoadingMore(true)
    const { data, error, count } = await listExercises({
      search, category, equipment, difficulty, favorites: onlyFavs, userId: profile?.id, limit: PAGE, offset: rows.length,
    })
    setLoadingMore(false)
    if (error) { toast('err', error.message); return }
    setRows((prev) => [...prev, ...data])
    if (count != null) setTotal(count)
  }

  useEffect(() => {
    const id = setTimeout(load, 250)
    return () => clearTimeout(id)
  }, [load])

  const name = (e: Exercise) => e.name_en || e.name_ar

  // Sections come from the rows already narrowed by search and filters, so a narrow
  // result collapses the sections it empties instead of leaving bare headers.
  const sections = useMemo(() => {
    const buckets = new Map<string, Exercise[]>()
    for (const g of GROUPS) buckets.set(g.key, [])
    const other: Exercise[] = []
    for (const e of rows) {
      const bucket = buckets.get(SECTION_OF[e.muscle_group ?? ''] ?? e.muscle_group ?? '')
      if (bucket) bucket.push(e)
      else other.push(e)
    }
    const out = GROUPS
      .map((g) => ({ ...g, items: buckets.get(g.key) ?? [] }))
      .filter((g) => g.items.length > 0)
    if (other.length) out.push({ key: 'other', ar: 'أخرى', en: 'Other', items: other })
    return out
  }, [rows])
  const altName = (_e: Exercise) => ''
  const isAdmin = profile?.role === 'admin'

  const openDetail = async (e: Exercise) => {
    setOpen(e)
    const { data } = await getExercise(e.id)
    if (data) setOpen(data)
  }

  const fav = async (e: Exercise) => {
    if (!profile) return
    const on = !favs.includes(e.id)
    const { error } = await toggleFavorite(profile.id, e.id, on)
    if (error) { toast('err', error.message); return }
    setFavs((prev) => (on ? [...prev, e.id] : prev.filter((x) => x !== e.id)))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !editing?.name_en || !editing?.name_ar || !editing?.muscle_group) {
      toast('err', t('common.required')); return
    }
    setSaving(true)
    const { error } = await saveExercise(editing as Exercise, profile.id)
    setSaving(false)
    if (error) { toast('err', error.message); return }
    toast('ok', t('common.saved'))
    setEditing(null); load()
  }

  const remove = async (id: string) => {
    if (!window.confirm(t('ex.delete.confirm'))) return
    const { error } = await deleteExercise(id)
    if (error) { toast('err', error.message); return }
    setOpen(null); load()
  }

  const canEdit = (e: Exercise) => isAdmin || (e.owner_id === profile?.id)

  const emptyForm: Partial<Exercise> = useMemo(() => ({
    name_en: '', name_ar: '', muscle_group: 'chest', equipment: 'barbell', difficulty: 'beginner',
    is_shared: false, video_url: '',
  }), [])

  const catLabel = (slug: string) => {
    const c = cats.find((x) => x.slug === slug)
    if (c) return lang === 'ar' ? c.name_ar : c.name_en
    const group = lang === 'ar' ? GROUP_AR[slug] : GROUP_EN[slug]
    return group ?? pretty(slug)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('ex.title')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{t('ex.title')}</h1>
          <p className="mt-1 text-sm text-chrome-muted">{t('ex.subtitle')}</p>
        </div>
        <Button onClick={() => setEditing({ ...emptyForm, is_shared: isAdmin })}><Plus className="h-4 w-4" /> {t('ex.new')}</Button>
      </div>

      <SplitsSection />

      <Card className="card-pad space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-chrome-faint" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('ex.search')} className="ps-9" />
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">{t('ex.category')}: {t('ex.all')}</option>
            {cats.map((c) => <option key={c.slug} value={c.slug}>{lang === 'ar' ? c.name_ar : c.name_en}</option>)}
          </select>
          <select className="input" value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            <option value="all">{t('ex.equipment')}: {t('ex.all')}</option>
            {EQUIPMENT.map((m) => <option key={m} value={m}>{equipmentText(m, lang)}</option>)}
          </select>
          <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="all">{t('ex.difficulty')}: {t('ex.all')}</option>
            {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => setOnlyFavs((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs ${onlyFavs ? 'border-gold/40 bg-gold/10 text-gold' : 'border-white/10 text-chrome-muted hover:text-chrome'}`}
          >
            <Heart className={`h-3.5 w-3.5 ${onlyFavs ? 'fill-current' : ''}`} /> {t('ex.favorites')}
          </button>
          <span className="text-xs text-chrome-faint">{total ?? rows.length} {t('ex.count')}</span>
        </div>
      </Card>

      {loading ? <Spinner label={t('common.loading')} /> : rows.length === 0 ? (
        <EmptyState title={t('ex.empty')} body={t('ex.subtitle')} />
      ) : (
        <div className="space-y-7">
          {sections.map((sec) => (
            <section key={sec.key} className="space-y-3">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-base font-700 text-chrome">{lang === 'ar' ? sec.ar : sec.en}</h2>
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] tabular-nums text-chrome-muted">{sec.items.length}</span>
                <div className="h-px min-w-0 flex-1 bg-white/[0.06]" />
              </div>
              <div className="grid gap-3 stagger sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sec.items.map((e) => (
            <div key={e.id} className="glass glass-hover overflow-hidden">
              <button onClick={() => openDetail(e)} className="block w-full text-start">
                {e.image_url ? (
                  <img src={e.image_url} alt={name(e)} loading="lazy" className="aspect-square w-full bg-white/[0.03] object-contain" />
                ) : (
                  <div className="flex aspect-square w-full items-center justify-center bg-white/[0.03] text-chrome-faint"><Dumbbell className="h-8 w-8" /></div>
                )}
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 dir="ltr" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} className="font-display text-sm font-600 leading-snug text-chrome">{name(e)}</h3>
                      
                    </div>
                    {!e.is_shared && <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-chrome-faint" />}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {e.dataset_category && <Badge>{catLabel(e.muscle_group)}</Badge>}
                    {e.equipment_slug && <Badge>{equipmentText(e.equipment_slug, lang)}</Badge>}
                    {e.difficulty && <Badge tone="good">{e.difficulty}</Badge>}
                  </div>
                </div>
              </button>
              <div className="flex items-center justify-between border-t border-white/[0.06] px-3 py-2">
                <button onClick={() => fav(e)} aria-label={t('ex.favorites')} className={favs.includes(e.id) ? 'text-gold' : 'text-chrome-faint hover:text-gold'}>
                  <Heart className={`h-4 w-4 ${favs.includes(e.id) ? 'fill-current' : ''}`} />
                </button>
                <button onClick={() => openDetail(e)} className="text-[11px] text-chrome-faint hover:text-neon">{t('ex.details')}</button>
              </div>
            </div>
          ))}
              </div>
            </section>
          ))}
          {total != null && rows.length < total && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <Button variant="ghost" onClick={loadMore} loading={loadingMore}>
                {t('ex.loadMore')} ({rows.length}/{total})
              </Button>
            </div>
          )}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setOpen(null)}>
          <div className="glass sheet-panel max-h-[90vh] w-full max-w-lg overflow-y-auto sm:p-0" onClick={(ev) => ev.stopPropagation()}>
            {open.image_url && (
              <img src={open.image_url} alt={name(open)} className="aspect-square w-full bg-white/[0.03] object-contain sm:max-h-72" />
            )}
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 dir="ltr" className="font-display text-lg font-700 text-chrome">{name(open)}</h2>
                  
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge>{catLabel(open.muscle_group)}</Badge>
                    {open.equipment_slug && <Badge>{equipmentText(open.equipment_slug, lang, true)}</Badge>}
                    {open.difficulty && <Badge tone="good">{open.difficulty}</Badge>}
                    <Badge tone={open.is_shared ? 'default' : 'warn'}>{open.is_shared ? t('ex.shared') : t('ex.private')}</Badge>
                  </div>
                </div>
                <button onClick={() => setOpen(null)} aria-label={t('common.close')} className="text-chrome-faint hover:text-chrome"><X className="h-5 w-5" /></button>
              </div>

              <div className="mt-4 space-y-4 text-sm">
                {(lang === 'ar' ? open.description_ar || open.description_en : open.description_en) && (
                  <p className="leading-relaxed text-chrome-muted">{lang === 'ar' ? open.description_ar || open.description_en : open.description_en}</p>
                )}
                {!!(open.primary_muscles?.length) && (
                  <section>
                    <h3 className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('ex.primary')}</h3>
                    <p className="mt-1 text-chrome-muted">{open.primary_muscles!.map((m) => muscleText(m, lang, true)).join(' · ')}</p>
                  </section>
                )}
                {!!(open.secondary_muscles?.length) && (
                  <section>
                    <h3 className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('ex.secondary')}</h3>
                    <p className="mt-1 text-chrome-muted">{open.secondary_muscles!.map((m) => muscleText(m, lang, true)).join(' · ')}</p>
                  </section>
                )}
                {(() => {
                  const steps = (lang === 'ar' ? open.instructions_ar || open.instructions_en : open.instructions_en)
                  if (!steps) return null
                  return (
                    <section>
                      <h3 className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('ex.instructions')}</h3>
                      <ol className="mt-1 list-decimal space-y-1 ps-4 leading-relaxed text-chrome-muted">
                        {steps.split('\n').filter(Boolean).map((step, i) => <li key={i}>{step}</li>)}
                      </ol>
                    </section>
                  )
                })()}
                {(() => {
                  const tips = (lang === 'ar' ? open.tips_ar || open.tips_en : open.tips_en)
                  if (!tips) return null
                  return (
                    <section>
                      <h3 className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('ex.tips')}</h3>
                      <ul className="mt-1 list-disc space-y-1 ps-4 leading-relaxed text-chrome-muted">
                        {tips.split('\n').filter(Boolean).map((tip, i) => <li key={i}>{tip}</li>)}
                      </ul>
                    </section>
                  )
                })()}
                {(lang === 'ar' ? open.mistakes_ar : open.mistakes_en) && (
                  <section>
                    <h3 className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('ex.mistakes')}</h3>
                    <p className="mt-1 leading-relaxed text-chrome-muted">{lang === 'ar' ? open.mistakes_ar : open.mistakes_en}</p>
                  </section>
                )}
                {open.video_url ? (
                  <a href={open.video_url} target="_blank" rel="noreferrer" className="block rounded-xl border border-white/10 px-3 py-2.5 hover:border-neon/40">
                    <span className="flex items-center gap-2 text-xs text-chrome-muted hover:text-neon">
                      <Youtube className="h-4 w-4 shrink-0" /> {t('ex.video')}
                    </span>
                    {open.video_title && <span dir="auto" className="mt-1 block text-[11px] leading-snug text-chrome">{open.video_title}</span>}
                    {open.video_channel && <span dir="auto" className="mt-0.5 block text-[10px] text-chrome-faint">{open.video_channel}</span>}
                  </a>
                ) : (
                  <p className="flex items-center gap-2 rounded-xl border border-white/[0.06] px-3 py-2.5 text-[11px] text-chrome-faint">
                    <Info className="h-3.5 w-3.5" /> {t('ex.no.video')}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => fav(open)}>
                  <Heart className={`h-4 w-4 ${favs.includes(open.id) ? 'fill-current text-gold' : ''}`} /> {t('ex.favorites')}
                </Button>
                {canEdit(open) && (
                  <>
                    <Button variant="ghost" onClick={() => { setEditing(open); setOpen(null) }}><Pencil className="h-4 w-4" /> {t('common.save')}</Button>
                    <Button variant="danger" onClick={() => remove(open.id)}><Trash2 className="h-4 w-4" /></Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setEditing(null)}>
          <form onSubmit={submit} className="glass max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6" onClick={(ev) => ev.stopPropagation()}>
            <h2 className="font-display text-lg font-700 text-chrome">{editing.id ? t('common.save') : t('ex.new')}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label={t('ex.name.en')}><Input value={editing.name_en ?? ''} onChange={(e) => setEditing({ ...editing, name_en: e.target.value })} required /></Field>
              <Field label={t('ex.name.ar')}><Input value={editing.name_ar ?? ''} onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })} required /></Field>
              <Field label={t('ex.muscle')}>
                <select className="input" value={editing.muscle_group} onChange={(e) => setEditing({ ...editing, muscle_group: e.target.value })}>
                  {cats.map((c) => <option key={c.slug} value={c.slug}>{lang === 'ar' ? c.name_ar : c.name_en}</option>)}
                  {!cats.length && ['chest', 'back', 'shoulders', 'arms', 'legs', 'abs', 'cardio'].map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Field>
              <Field label={t('ex.equipment')}>
                <select className="input" value={editing.equipment_slug ?? editing.equipment ?? 'barbell'} onChange={(e) => setEditing({ ...editing, equipment: e.target.value, equipment_slug: e.target.value })}>
                  {EQUIPMENT.map((m) => <option key={m} value={m}>{equipmentText(m, lang)}</option>)}
                </select>
              </Field>
              <Field label={t('ex.difficulty')}>
                <select className="input" value={editing.difficulty ?? 'beginner'} onChange={(e) => setEditing({ ...editing, difficulty: e.target.value })}>
                  {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </Field>
              <Field label={t('ex.image')}><Input value={editing.image_url ?? ''} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} placeholder="https://..." /></Field>
              <div className="sm:col-span-2"><Field label={t('ex.video')}><Input value={editing.video_url ?? ''} onChange={(e) => setEditing({ ...editing, video_url: e.target.value })} placeholder="https://youtube.com/..." /></Field></div>
              <div className="sm:col-span-2"><Field label={t('ex.instructions')}><textarea className="input min-h-[80px]" value={(lang === 'ar' ? editing.instructions_ar : editing.instructions_en) ?? ''} onChange={(e) => setEditing(lang === 'ar' ? { ...editing, instructions_ar: e.target.value } : { ...editing, instructions_en: e.target.value })} /></Field></div>
              <div className="sm:col-span-2"><Field label={t('ex.tips')}><textarea className="input min-h-[60px]" value={(lang === 'ar' ? editing.tips_ar : editing.tips_en) ?? ''} onChange={(e) => setEditing(lang === 'ar' ? { ...editing, tips_ar: e.target.value } : { ...editing, tips_en: e.target.value })} /></Field></div>
              {isAdmin && (
                <label className="flex items-center gap-2 text-xs text-chrome-muted sm:col-span-2">
                  <input type="checkbox" checked={Boolean(editing.is_shared)} onChange={(e) => setEditing({ ...editing, is_shared: e.target.checked })} className="h-3.5 w-3.5 accent-[#3DFF9E]" />
                  {t('ex.shared')}
                </label>
              )}
            </div>
            <div className="mt-5 flex gap-2">
              <Button type="submit" loading={saving} className="flex-1">{t('ex.save')}</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
