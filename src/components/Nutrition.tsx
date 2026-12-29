import { useEffect, useMemo, useRef, useState } from 'react'
import { Droplets, Plus, Search, Star, Trash2, X } from 'lucide-react'
import { Button, Field, Input, useToast } from './ui'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { enqueue, isNetworkError, newClientId } from '../lib/offline'

type Food = {
  id: string
  name_en: string
  name_ar: string
  serving_size: number
  serving_unit: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

type Item = {
  id: string
  name: string
  quantity: number
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  is_estimate: boolean
}

type Meal = { id: string; category: string; meal_items: Item[] }

const CATEGORIES = ['breakfast', 'lunch', 'dinner', 'snack'] as const
const todayIso = () => new Date().toISOString().slice(0, 10)

/** Today's nutrition: meals with items, add-food flow and water logging.
 *  Everything here writes to real rows (meals, meal_items, water_logs) — no demo data. */
export function NutritionCard({ onSaved }: { onSaved?: () => void }) {
  const { t } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const [meals, setMeals] = useState<Meal[]>([])
  const [water, setWater] = useState(0)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    if (!profile) return
    const [m, w] = await Promise.all([
      supabase.from('meals').select('id,category,meal_items(id,name,quantity,calories,protein_g,carbs_g,fat_g,is_estimate)')
        .eq('owner_id', profile.id).eq('meal_date', todayIso()).order('created_at'),
      supabase.from('water_logs').select('amount_ml').eq('owner_id', profile.id).eq('log_date', todayIso()),
    ])
    setMeals(((m.data ?? []) as unknown as Meal[]))
    setWater(((w.data ?? []) as { amount_ml: number }[]).reduce((a, r) => a + Number(r.amount_ml || 0), 0))
  }

  useEffect(() => { void load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile?.id])

  const totals = useMemo(() => {
    const acc = { kcal: 0, p: 0, c: 0, f: 0 }
    for (const m of meals) for (const i of m.meal_items ?? []) {
      acc.kcal += Number(i.calories || 0); acc.p += Number(i.protein_g || 0)
      acc.c += Number(i.carbs_g || 0); acc.f += Number(i.fat_g || 0)
    }
    return acc
  }, [meals])

  async function addWater(ml: number) {
    if (!profile) return
    setBusy(true)
    const row = { owner_id: profile.id, log_date: todayIso(), amount_ml: ml, client_id: newClientId() }
    const { error } = await supabase.from('water_logs').insert(row)
    setBusy(false)
    if (error) {
      // No connection: keep the glass and send it when the device is back online.
      if (isNetworkError(error)) { enqueue('water_logs', [row]); toast('ok', t('off.offline')); return }
      return toast('err', error.message)
    }
    await load(); onSaved?.()
  }

  async function removeItem(itemId: string) {
    const { error } = await supabase.from('meal_items').delete().eq('id', itemId)
    if (error) return toast('err', error.message)
    await load(); onSaved?.()
  }

  return (
    <>
      <div className="card-pad glass">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="kicker mb-1">{t('dash.nutrition')}</div>
            <div className="font-display text-xl font-700 text-chrome">{totals.kcal.toLocaleString()} kcal</div>
            <div className="mt-1 flex gap-3 text-[11px] text-chrome-muted">
              <span>{t('nut.protein')} {Math.round(totals.p)}g</span>
              <span>{t('nut.carbs')} {Math.round(totals.c)}g</span>
              <span>{t('nut.fat')} {Math.round(totals.f)}g</span>
            </div>
          </div>
          <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> {t('nut.add')}</Button>
        </div>

        {meals.length === 0 ? (
          <p className="mt-4 text-xs text-chrome-muted">{t('dash.nutrition.empty')}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {meals.map((m) => (
              <li key={m.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                <div className="mb-1 flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-chrome-faint">
                  <span>{t(`nut.cat.${m.category}`)}</span>
                  <span>{Math.round((m.meal_items ?? []).reduce((a, i) => a + Number(i.calories || 0), 0))} kcal</span>
                </div>
                <ul className="space-y-1">
                  {(m.meal_items ?? []).map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2 text-xs text-chrome-muted">
                      <span className="truncate">{i.name}{i.is_estimate ? ` · ${t('nut.estimate')}` : ''}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span>{Math.round(Number(i.calories))} kcal</span>
                        <button onClick={() => removeItem(i.id)} className="text-chrome-faint hover:text-red-300" aria-label={t('common.delete')}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2.5">
          <span className="flex items-center gap-2 text-xs text-chrome-muted"><Droplets className="h-3.5 w-3.5 text-neon/80" /> {water.toLocaleString()} ml</span>
          <span className="flex gap-1.5">
            {[250, 500].map((ml) => (
              <button key={ml} onClick={() => addWater(ml)} disabled={busy}
                className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-chrome-muted hover:border-neon/40 hover:text-neon disabled:opacity-50">
                +{ml}
              </button>
            ))}
          </span>
        </div>
      </div>

      {open && <AddMealModal onClose={() => setOpen(false)} onSaved={async () => { await load(); onSaved?.() }} />}
    </>
  )
}

function AddMealModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> | void }) {
  const { t } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const [category, setCategory] = useState<string>('breakfast')
  const [q, setQ] = useState('')
  const [foods, setFoods] = useState<Food[]>([])
  const [picked, setPicked] = useState<Food | null>(null)
  const [qty, setQty] = useState(1)
  const [manual, setManual] = useState(false)
  const [m, setM] = useState({ name: '', calories: '', protein: '', carbs: '', fat: '' })
  const [busy, setBusy] = useState(false)
  const [favs, setFavs] = useState<string[]>([])
  const [favOnly, setFavOnly] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    ;(async () => {
      const { data } = await supabase.from('food_favorites').select('food_id')
      setFavs(((data ?? []) as { food_id: string }[]).map((r) => r.food_id))
    })()
  }, [])

  useEffect(() => {
    window.clearTimeout(timer.current)
    if (q.trim().length < 2) { setFoods([]); return }
    timer.current = window.setTimeout(async () => {
      const term = q.trim()
      const { data } = await supabase.from('foods')
        .select('id,name_en,name_ar,serving_size,serving_unit,calories,protein_g,carbs_g,fat_g')
        .or(`name_ar.ilike.%${term}%,name_en.ilike.%${term}%`).limit(12)
      let list = (data ?? []) as Food[]
      if (favOnly) list = list.filter((f) => favs.includes(f.id))
      list = [...list].sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id)))
      setFoods(list)
    }, 300)
    return () => window.clearTimeout(timer.current)
  }, [q, favOnly, favs])

  async function save() {
    if (!profile) return
    setBusy(true)
    try {
      const offlineMealId = newClientId()
      if (!picked && !(manual && m.name.trim())) throw new Error(t('nut.pickSomething'))
      const mealRow = { id: offlineMealId, client_id: offlineMealId, owner_id: profile.id, meal_date: todayIso(), category }
      let mealId = offlineMealId
      let mealOffline = false
      const { data: meal, error: mealErr } = await supabase.from('meals')
        .insert(mealRow).select('id').single()
      if (mealErr) {
        if (!isNetworkError(mealErr)) throw mealErr
        mealOffline = true
      } else if (meal?.id) mealId = meal.id as string

      const rows = [] as Record<string, unknown>[]
      if (picked) {
        const k = Number(qty) || 1
        rows.push({
          meal_id: mealId, food_id: picked.id, name: picked.name_ar || picked.name_en,
          quantity: k, serving_size: picked.serving_size, serving_unit: picked.serving_unit,
          calories: Number(picked.calories) * k, protein_g: Number(picked.protein_g) * k,
          carbs_g: Number(picked.carbs_g) * k, fat_g: Number(picked.fat_g) * k,
          sugar_g: 0, fiber_g: 0, is_estimate: false,
        })
      }
      if (manual && m.name.trim()) {
        rows.push({
          meal_id: mealId, food_id: null, name: m.name.trim(), quantity: 1, serving_size: 1, serving_unit: t('nut.serving'),
          calories: Number(m.calories) || 0, protein_g: Number(m.protein) || 0,
          carbs_g: Number(m.carbs) || 0, fat_g: Number(m.fat) || 0,
          sugar_g: 0, fiber_g: 0, is_estimate: true,
        })
      }
      if (!rows.length) throw new Error(t('nut.pickSomething'))
      if (mealOffline) {
        enqueue('meals', [mealRow])
        enqueue('meal_items', rows)
        toast('ok', t('off.offline'))
        onClose()
        return
      }
      const { error: itemErr } = await supabase.from('meal_items').insert(rows)
      if (itemErr) {
        if (isNetworkError(itemErr)) {
          enqueue('meal_items', rows)
          toast('ok', t('off.offline'))
          onClose()
          return
        }
        throw itemErr
      }
      await onSaved()
      toast('ok', t('nut.saved'))
      onClose()
    } catch (e) {
      toast('err', (e as Error).message)
    } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClose}>
      <div className="glass w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-700 text-chrome">{t('nut.add')}</h2>
          <button onClick={onClose} className="text-chrome-faint hover:text-chrome"><X className="h-4 w-4" /></button>
        </div>

        <div className="mb-3 flex gap-1.5">
          {CATEGORIES.map((c) => (
            <button key={c} onClick={() => setCategory(c)}
              className={`flex-1 rounded-lg border px-2 py-1.5 text-[11px] ${category === c ? 'border-neon/50 bg-neon/10 text-neon' : 'border-white/10 text-chrome-muted'}`}>
              {t(`nut.cat.${c}`)}
            </button>
          ))}
        </div>

        <Field label={t('nut.search')}>
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-chrome-faint" />
            <Input value={q} onChange={(e) => { setQ(e.target.value); setPicked(null) }} placeholder={t('nut.searchPh')} className="ps-9" />
          </div>
        </Field>

        <button onClick={() => setFavOnly((v) => !v)} className={`mt-2 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] ${favOnly ? 'border-gold/40 bg-gold/10 text-gold' : 'border-white/10 text-chrome-muted'}`}>
          <Star className={`h-3 w-3 ${favOnly ? 'fill-current' : ''}`} /> {t('nut.favOnly')}
        </button>

        {foods.length > 0 && (
          <ul className="mt-2 max-h-40 overflow-auto rounded-xl border border-white/10">
            {foods.map((f) => (
              <li key={f.id}>
                <button onClick={() => { setPicked(f); setQ(f.name_ar || f.name_en) }}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-xs hover:bg-white/[0.04] ${picked?.id === f.id ? 'text-neon' : 'text-chrome-muted'}`}>
                  <span className="truncate">{f.name_ar || f.name_en}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-[11px] text-chrome-faint">{Math.round(Number(f.calories))} kcal</span>
                    <span role="button" tabIndex={0}
                      onClick={async (ev) => {
                        ev.stopPropagation()
                        const on = !favs.includes(f.id)
                        setFavs((prev) => (on ? [...prev, f.id] : prev.filter((x) => x !== f.id)))
                        if (on) await supabase.from('food_favorites').insert({ user_id: profile!.id, food_id: f.id })
                        else await supabase.from('food_favorites').delete().eq('user_id', profile!.id).eq('food_id', f.id)
                      }}
                      className={favs.includes(f.id) ? 'text-gold' : 'text-chrome-faint hover:text-gold'}>
                      <Star className={`h-3.5 w-3.5 ${favs.includes(f.id) ? 'fill-current' : ''}`} />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {picked && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Field label={t('nut.qty')}><Input type="number" min={0.25} step={0.25} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>
            <div className="flex items-end text-xs text-chrome-muted">
              {Math.round(Number(picked.calories) * (Number(qty) || 1))} kcal · {picked.serving_size} {picked.serving_unit}
            </div>
          </div>
        )}

        <button onClick={() => setManual((v) => !v)} className="mt-3 text-[11px] text-neon/80 hover:text-neon">
          {manual ? t('nut.hideManual') : t('nut.manual')}
        </button>
        {manual && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="col-span-2"><Field label={t('nut.name')}><Input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></Field></div>
            <Field label={t('nut.kcal')}><Input type="number" value={m.calories} onChange={(e) => setM({ ...m, calories: e.target.value })} /></Field>
            <Field label={t('nut.protein')}><Input type="number" value={m.protein} onChange={(e) => setM({ ...m, protein: e.target.value })} /></Field>
            <Field label={t('nut.carbs')}><Input type="number" value={m.carbs} onChange={(e) => setM({ ...m, carbs: e.target.value })} /></Field>
            <Field label={t('nut.fat')}><Input type="number" value={m.fat} onChange={(e) => setM({ ...m, fat: e.target.value })} /></Field>
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onClose}>{t('common.cancel')}</Button>
          <Button className="flex-1" loading={busy} onClick={save}>{t('common.save')}</Button>
        </div>
      </div>
    </div>
  )
}
