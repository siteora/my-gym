import { supabase } from './supabase'

export type SplitDay = { day: number; en: string; ar: string; kind: 'train' | 'rest'; muscles: string[] }

export type SplitTemplate = {
  id: string
  slug: string
  name_en: string
  name_ar: string
  summary_en: string | null
  summary_ar: string | null
  days: SplitDay[]
  focus: string[]
  owner_id: string | null
  is_shared: boolean
  enabled: boolean
  forked_from: string | null
  sort_order: number
  audience: 'male' | 'female' | 'all'
}

export type SplitExercise = {
  id: string
  template_id: string
  day: number
  position: number
  exercise_id: string
  sets: number
  reps: string
  exercises?: { name_en: string; name_ar: string; muscle_group: string | null; image_url: string | null } | null
}

const COLS = 'id,slug,name_en,name_ar,summary_en,summary_ar,days,focus,owner_id,is_shared,enabled,forked_from,sort_order,audience'

/** Shared templates plus this member's own copies. Disabled shared templates stay out of the list. */
/** Shared templates for this member's audience, plus this member's own copies. */
export async function listSplits(userId?: string, audience?: 'male' | 'female', isAdmin = false) {
  let q = supabase.from('split_templates').select(COLS).order('sort_order').order('name_en')
  const { data, error } = await q
  if (error) return { data: [] as SplitTemplate[], error }
  const rows = (data ?? []) as unknown as SplitTemplate[]
  const mine = audience ?? 'male'
  const visible = rows.filter((t) => {
    if (t.owner_id === userId) return true
    if (!t.is_shared || !t.enabled) return false
    if (isAdmin) return true
    return t.audience === mine || t.audience === 'all'
  })
  return { data: visible, error: null }
}

export async function getSplit(idOrSlug: string) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug)
  const q = supabase.from('split_templates').select(COLS)
  const { data, error } = await (isUuid ? q.eq('id', idOrSlug) : q.eq('slug', idOrSlug)).maybeSingle()
  return { data: (data as unknown as SplitTemplate) ?? null, error }
}

export async function listSplitExercises(templateId: string) {
  const { data, error } = await supabase
    .from('split_template_exercises')
    .select('id,template_id,day,position,exercise_id,sets,reps,exercises(name_en,name_ar,muscle_group,image_url)')
    .eq('template_id', templateId)
    .order('day')
    .order('position')
  return { data: (data ?? []) as unknown as SplitExercise[], error }
}

/** A personal copy of a shared template: days and exercises copied, the original never touched. */
export async function forkSplit(source: SplitTemplate, userId: string) {
  const slug = `${source.slug}-copy-${Math.random().toString(36).slice(2, 7)}`
  const { data, error } = await supabase
    .from('split_templates')
    .insert({
      slug,
      name_en: source.name_en,
      name_ar: `${source.name_ar} (نسختي)`,
      summary_en: source.summary_en,
      summary_ar: source.summary_ar,
      days: source.days,
      focus: source.focus,
      owner_id: userId,
      is_shared: false,
      enabled: true,
      forked_from: source.id,
      sort_order: 999,
      audience: source.audience,
    })
    .select(COLS)
    .single()
  if (error || !data) return { data: null, error }
  const copy = data as unknown as SplitTemplate
  const { data: src } = await listSplitExercises(source.id)
  if (src.length) {
    const rows = src.map((x) => ({
      template_id: copy.id, day: x.day, position: x.position, exercise_id: x.exercise_id, sets: x.sets, reps: x.reps,
    }))
    const { error: e2 } = await supabase.from('split_template_exercises').insert(rows)
    if (e2) return { data: null, error: e2 }
  }
  return { data: copy, error: null }
}

export async function updateSplit(id: string, patch: Partial<SplitTemplate>) {
  const { error } = await supabase.from('split_templates').update(patch).eq('id', id)
  return { error }
}

export async function deleteSplit(id: string) {
  const { error } = await supabase.from('split_templates').delete().eq('id', id)
  return { error }
}

export async function addSplitExercise(templateId: string, day: number, exerciseId: string) {
  const { data: last } = await supabase
    .from('split_template_exercises')
    .select('position')
    .eq('template_id', templateId)
    .eq('day', day)
    .order('position', { ascending: false })
    .limit(1)
  const pos = (last?.[0]?.position ?? -1) + 1
  const { error } = await supabase
    .from('split_template_exercises')
    .insert({ template_id: templateId, day, position: pos, exercise_id: exerciseId })
  return { error }
}

export async function removeSplitExercise(id: string) {
  const { error } = await supabase.from('split_template_exercises').delete().eq('id', id)
  return { error }
}

export async function moveSplitExercise(row: SplitExercise, direction: -1 | 1) {
  const { error } = await supabase
    .from('split_template_exercises')
    .update({ position: row.position + direction })
    .eq('id', row.id)
  return { error }
}

export async function setSplitDayKind(t: SplitTemplate, day: number, kind: 'train' | 'rest') {
  const days = t.days.map((d) => (d.day === day ? { ...d, kind, muscles: kind === 'rest' ? [] : d.muscles } : d))
  return updateSplit(t.id, { days })
}

/** A new shared template for the admin to fill in. */
export async function createSplit(audience: 'male' | 'female' | 'all' = 'male') {
  const slug = `custom-${Math.random().toString(36).slice(2, 8)}`
  const days: SplitDay[] = Array.from({ length: 7 }, (_, i) => ({
    day: i + 1, en: `Day ${i + 1}`, ar: `اليوم ${i + 1}`, kind: i < 3 ? 'train' : 'rest', muscles: [],
  }))
  const { data, error } = await supabase
    .from('split_templates')
    .insert({ slug, name_en: 'New split', name_ar: 'تقسيم جديد', days, focus: [], is_shared: true, enabled: true, sort_order: 100, audience })
    .select(COLS)
    .single()
  return { data: (data as unknown as SplitTemplate) ?? null, error }
}

const PLAN_TYPE: Record<string, string> = {
  ppl: 'push_pull_legs',
  'upper-lower': 'upper_lower',
  'bro-split': 'bro_split',
  'full-body': 'full_body',
}

/**
 * Turns a split's training days into real plans in the plan builder: one plan per
 * training day, exercises in the split's order with its sets and reps. Rest days
 * stay rest and produce no plan, and the shared template is never modified.
 */
export async function createPlansFromSplit(split: SplitTemplate, userId: string) {
  const { data: rows } = await listSplitExercises(split.id)
  const { data: existing } = await supabase
    .from('workout_plans')
    .select('name')
    .eq('owner_id', userId)
    .eq('archived', false)
  const taken = new Set((existing ?? []).map((p: { name: string }) => p.name))
  const created: string[] = []

  for (const d of split.days) {
    if (d.kind !== 'train') continue
    const items = rows.filter((r) => r.day === d.day).sort((a, b) => a.position - b.position)
    if (!items.length) continue
    let name = `${split.name_ar} — اليوم ${d.day}: ${d.ar}`
    if (taken.has(name)) {
      let i = 2
      while (taken.has(`${name} (${i})`)) i += 1
      name = `${name} (${i})`
    }
    taken.add(name)
    const { data: plan, error } = await supabase
      .from('workout_plans')
      .insert({
        owner_id: userId,
        name,
        split_type: PLAN_TYPE[split.slug] ?? 'custom',
        description: split.summary_ar ?? null,
        source_split_id: split.id,
        source_day: d.day,
      })
      .select('id')
      .single()
    if (error || !plan) return { created, error }
    const { error: e2 } = await supabase.from('workout_plan_exercises').insert(
      items.map((it, i) => ({
        plan_id: plan.id, exercise_id: it.exercise_id, position: i,
        sets: it.sets, reps: it.reps, rest_seconds: 90,
      })),
    )
    if (e2) return { created, error: e2 }
    created.push(name)
  }
  return { created, error: null }
}
