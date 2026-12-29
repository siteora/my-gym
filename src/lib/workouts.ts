import { supabase } from './supabase'
import { enqueue, isNetworkError, newClientId } from './offline'

export type Exercise = {
  id: string; slug: string | null; name_en: string; name_ar: string
  muscle_group: string; equipment: string | null; difficulty: string | null
  instructions_en: string | null; instructions_ar: string | null
  tips_en: string | null; tips_ar: string | null
  mistakes_en: string | null; mistakes_ar: string | null
  image_url: string | null; video_url: string | null
  video_title?: string | null; video_channel?: string | null
  is_shared: boolean; owner_id: string | null; source: string
  repdb_id?: string | null
  description_en?: string | null
  description_ar?: string | null
  primary_muscles?: string[] | null
  secondary_muscles?: string[] | null
  equipment_slug?: string | null
  body_part?: string | null
  dataset_category?: string | null
  met?: number | null
  image_start?: string | null
  image_peak?: string | null
  is_enabled?: boolean
}

export type ExerciseCategory = { slug: string; name_en: string; name_ar: string; sort: number }

export type PlanItem = {
  id?: string; exercise_id: string; position: number
  sets: number; reps: string; target_weight_kg: number | null
  rest_seconds: number; notes: string | null
  exercises?: Exercise
}

export type Plan = {
  id: string; owner_id: string; name: string; split_type: string | null
  description: string | null; forked_from: string | null; archived: boolean
  created_at: string; workout_plan_exercises?: PlanItem[]
}

export type Session = {
  id: string; owner_id: string; plan_id: string | null; name: string | null
  status: string; started_at: string; completed_at: string | null
  duration_seconds: number | null; total_volume_kg: number; notes: string | null
}

export type WorkoutSet = {
  id: string; session_id: string; exercise_id: string; set_number: number
  reps: number | null; weight_kg: number | null; rpe: number | null
  rest_seconds: number | null; completed: boolean
}

const EXERCISE_LIST_COLUMNS =
  'id,slug,name_en,name_ar,muscle_group,equipment,equipment_slug,difficulty,image_url,video_url,video_title,video_channel,primary_muscles,secondary_muscles,dataset_category,met,is_shared,owner_id,source,is_enabled'

export async function listExercises(opts: { search?: string; category?: string; equipment?: string; difficulty?: string; favorites?: boolean; userId?: string; limit?: number; offset?: number } = {}) {
  const cols = opts.category && opts.category !== 'all'
    ? `${EXERCISE_LIST_COLUMNS},exercise_category_links!inner(category_slug)`
    : EXERCISE_LIST_COLUMNS
  // The library is bigger than any page of it, so the counter needs the real total:
  // count: 'exact' reports every matching row, not just the ones this call returns.
  let q = supabase.from('exercises').select(cols, { count: 'exact' }).eq('is_enabled', true).order('name_en')
  if (opts.category && opts.category !== 'all') q = q.eq('exercise_category_links.category_slug', opts.category)
  if (opts.equipment && opts.equipment !== 'all') q = q.eq('equipment_slug', opts.equipment)
  if (opts.difficulty && opts.difficulty !== 'all') q = q.eq('difficulty', opts.difficulty)
  if (opts.favorites && opts.userId) {
    const { data: favs } = await supabase.from('exercise_favorites').select('exercise_id').eq('user_id', opts.userId)
    const ids = (favs ?? []).map((f: any) => f.exercise_id)
    if (!ids.length) return { data: [] as Exercise[], error: null, count: 0 }
    q = q.in('id', ids)
  }
  if (opts.search?.trim()) {
    const s = opts.search.trim().replace(/[%,()]/g, ' ')
    q = q.or(`name_en.ilike.%${s}%,name_ar.ilike.%${s}%`)
  }
  const lim = opts.limit ?? 40
  const off = opts.offset ?? 0
  const { data, error, count } = await q.range(off, off + lim - 1)
  return { data: (data as unknown as Exercise[]) ?? [], error, count: count ?? null }
}

export async function getExercise(id: string) {
  const { data, error } = await supabase.from('exercises').select('*').eq('id', id).maybeSingle()
  return { data: (data as Exercise) ?? null, error }
}

export async function listCategories() {
  const { data, error } = await supabase.from('exercise_categories').select('*').order('sort')
  return { data: (data as ExerciseCategory[]) ?? [], error }
}

export async function listFavoriteIds(userId: string) {
  const { data, error } = await supabase.from('exercise_favorites').select('exercise_id').eq('user_id', userId)
  return { data: ((data ?? []) as any[]).map((r) => r.exercise_id as string), error }
}

export async function toggleFavorite(userId: string, exerciseId: string, on: boolean) {
  if (on) {
    const { error } = await supabase.from('exercise_favorites').insert({ user_id: userId, exercise_id: exerciseId })
    return { error }
  }
  const { error } = await supabase.from('exercise_favorites').delete().eq('user_id', userId).eq('exercise_id', exerciseId)
  return { error }
}

export async function saveExercise(input: Partial<Exercise> & { name_en: string; name_ar: string; muscle_group: string }, userId: string) {
  const payload = {
    name_en: input.name_en, name_ar: input.name_ar, muscle_group: input.muscle_group,
    equipment: input.equipment ?? null, difficulty: input.difficulty ?? null,
    instructions_en: input.instructions_en ?? null, instructions_ar: input.instructions_ar ?? null,
    tips_en: input.tips_en ?? null, tips_ar: input.tips_ar ?? null,
    mistakes_en: input.mistakes_en ?? null, mistakes_ar: input.mistakes_ar ?? null,
    image_url: input.image_url ?? null, video_url: input.video_url ?? null,
  }
  if (input.id) {
    const { error } = await supabase.from('exercises').update(payload).eq('id', input.id)
    return { error }
  }
  const { error } = await supabase.from('exercises').insert({
    ...payload, is_shared: Boolean(input.is_shared), owner_id: input.is_shared ? null : userId,
    source: input.is_shared ? 'admin' : 'member', created_by: userId,
  })
  return { error }
}

export async function deleteExercise(id: string) {
  const { error } = await supabase.from('exercises').delete().eq('id', id)
  return { error }
}

export async function listPlans() {
  const { data, error } = await supabase
    .from('workout_plans')
    .select('*, workout_plan_exercises(*, exercises(*))')
    .eq('archived', false)
    .order('created_at', { ascending: false })
  return { data: (data as Plan[]) ?? [], error }
}

export async function createPlan(input: {
  name: string; split_type: string; owner_id: string; items: PlanItem[]; forked_from?: string | null
}) {
  const { data, error } = await supabase.from('workout_plans').insert({
    owner_id: input.owner_id, name: input.name, split_type: input.split_type, forked_from: input.forked_from ?? null,
  }).select().single()
  if (error || !data) return { error, planId: null as string | null }
  if (input.items.length) {
    const rows = input.items.map((it, i) => ({
      plan_id: data.id, exercise_id: it.exercise_id, position: i,
      sets: it.sets, reps: it.reps, target_weight_kg: it.target_weight_kg,
      rest_seconds: it.rest_seconds, notes: it.notes,
    }))
    const { error: itemsErr } = await supabase.from('workout_plan_exercises').insert(rows)
    if (itemsErr) return { error: itemsErr, planId: data.id as string }
  }
  return { error: null, planId: data.id as string }
}

export async function deletePlan(id: string) {
  const { error } = await supabase.from('workout_plans').delete().eq('id', id)
  return { error }
}

export async function startSession(plan: Plan | null, userId: string) {
  const existing = await supabase.from('workout_sessions').select('*')
    .eq('owner_id', userId).eq('status', 'in_progress')
    .order('started_at', { ascending: false }).limit(1).maybeSingle()
  if (existing.data) return { session: existing.data as Session, resumed: true, error: existing.error }

  const { data, error } = await supabase.from('workout_sessions').insert({
    owner_id: userId, plan_id: plan?.id ?? null, name: plan?.name ?? 'Workout', status: 'in_progress',
  }).select().single()
  return { session: (data as Session) ?? null, resumed: false, error }
}

export async function listSets(sessionId: string) {
  const { data, error } = await supabase.from('workout_sets').select('*').eq('session_id', sessionId).order('set_number')
  return { data: (data as WorkoutSet[]) ?? [], error }
}

export async function saveSet(row: {
  id?: string; session_id: string; exercise_id: string; set_number: number
  reps: number | null; weight_kg: number | null; rest_seconds: number | null; completed: boolean
}) {
  if (row.id) {
    const { error } = await supabase.from('workout_sets').update({
      reps: row.reps, weight_kg: row.weight_kg, rest_seconds: row.rest_seconds, completed: row.completed,
    }).eq('id', row.id)
    return { error, id: row.id }
  }
  const payload = {
    session_id: row.session_id, exercise_id: row.exercise_id, set_number: row.set_number,
    reps: row.reps, weight_kg: row.weight_kg, rest_seconds: row.rest_seconds, completed: row.completed,
    client_id: newClientId(),
  }
  const { data, error } = await supabase.from('workout_sets').insert(payload).select('id').single()
  // Logged mid-set with no signal: hold it on the device and send it later.
  if (error && isNetworkError(error)) { enqueue('workout_sets', [payload]); return { error: null, id: undefined, queued: true } }
  return { error, id: (data?.id as string) ?? undefined }
}

export async function deleteSet(id: string) {
  const { error } = await supabase.from('workout_sets').delete().eq('id', id)
  return { error }
}

export type FinishSummary = {
  volume: number; sets: number; durationSeconds: number
  prs: { exercise: string; weight: number }[]
  comparison: { exercise: string; best: number; previous: number | null }[]
  previousFound: boolean
}

export async function finishSession(session: Session, userId: string): Promise<{ summary: FinishSummary | null; error: unknown }> {
  const { data: sets, error: setsErr } = await supabase.from('workout_sets').select('*').eq('session_id', session.id)
  if (setsErr) return { summary: null, error: setsErr }

  const rows = (sets ?? []) as WorkoutSet[]
  const volume = rows.reduce((a, s) => a + Number(s.weight_kg ?? 0) * Number(s.reps ?? 0), 0)
  const done = rows.filter((s) => s.completed)
  const duration = Math.max(0, Math.round((Date.now() - new Date(session.started_at).getTime()) / 1000))

  let previous: WorkoutSet[] = []
  let previousFound = false
  if (session.plan_id) {
    const { data: prev } = await supabase.from('workout_sessions').select('id')
      .eq('owner_id', userId).eq('plan_id', session.plan_id).eq('status', 'completed')
      .neq('id', session.id).order('started_at', { ascending: false }).limit(1).maybeSingle()
    if (prev?.id) {
      previousFound = true
      const { data: prevSets } = await supabase.from('workout_sets').select('*').eq('session_id', prev.id)
      previous = (prevSets ?? []) as WorkoutSet[]
    }
  }

  const bestByExercise = new Map<string, number>()
  for (const s of done) {
    const w = Number(s.weight_kg ?? 0)
    if (w > (bestByExercise.get(s.exercise_id) ?? 0)) bestByExercise.set(s.exercise_id, w)
  }

  const { data: existingPrs } = await supabase.from('personal_records')
    .select('exercise_id,value').eq('owner_id', userId).eq('kind', 'max_weight')
  const prMap = new Map<string, number>((existingPrs ?? []).map((p: any) => [p.exercise_id, Number(p.value)]))

  const newPrs: { exercise: string; weight: number }[] = []
  const comparisons: { exercise: string; best: number; previous: number | null }[] = []
  const exerciseIds = [...bestByExercise.keys()]

  let names = new Map<string, string>()
  if (exerciseIds.length) {
    const { data: exs } = await supabase.from('exercises').select('id,name_en').in('id', exerciseIds)
    names = new Map((exs ?? []).map((e: any) => [e.id, e.name_en as string]))
  }

  for (const [exerciseId, best] of bestByExercise) {
    const name = names.get(exerciseId) ?? 'Exercise'
    const prevBest = previous.length
      ? Math.max(0, ...previous.filter((s) => s.exercise_id === exerciseId).map((s) => Number(s.weight_kg ?? 0)))
      : null
    comparisons.push({ exercise: name, best, previous: previousFound ? prevBest : null })
    if (best > (prMap.get(exerciseId) ?? 0)) {
      newPrs.push({ exercise: name, weight: best })
      await supabase.from('personal_records').insert({
        owner_id: userId, exercise_id: exerciseId, kind: 'max_weight', value: best, unit: 'kg', session_id: session.id,
      })
    }
  }

  const { error: updErr } = await supabase.from('workout_sessions').update({
    status: 'completed', completed_at: new Date().toISOString(),
    duration_seconds: duration, total_volume_kg: volume,
  }).eq('id', session.id)
  if (updErr) return { summary: null, error: updErr }

  await supabase.from('activity_logs').insert({
    user_id: userId, action: 'workout.completed', entity_type: 'workout_session', entity_id: session.id,
    meta: { volume, sets: done.length },
  })

  return {
    summary: { volume, sets: done.length, durationSeconds: duration, prs: newPrs, comparison: comparisons, previousFound },
    error: null,
  }
}

export async function listHistory(userId: string, limit = 20) {
  const { data, error } = await supabase.from('workout_sessions')
    .select('*').eq('owner_id', userId).eq('status', 'completed')
    .order('started_at', { ascending: false }).limit(limit)
  return { data: (data as Session[]) ?? [], error }
}

export const SPLIT_TEMPLATES: Record<string, string[]> = {
  push_pull_legs: ['bench-press', 'overhead-press', 'triceps-pushdown', 'lat-pulldown', 'barbell-row', 'barbell-curl', 'back-squat', 'leg-press', 'calf-raise'],
  upper_lower: ['bench-press', 'barbell-row', 'overhead-press', 'lat-pulldown', 'back-squat', 'romanian-deadlift', 'leg-press', 'calf-raise'],
  bro_split: ['bench-press', 'incline-dumbbell-press', 'lat-pulldown', 'seated-cable-row', 'overhead-press', 'lateral-raise', 'barbell-curl', 'triceps-pushdown'],
  full_body: ['back-squat', 'bench-press', 'barbell-row', 'overhead-press', 'romanian-deadlift', 'plank'],
}
