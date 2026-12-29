import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Dumbbell, Flame, Trophy, Droplets, Plus, ArrowRight, Activity, CalendarDays } from 'lucide-react'
import { Card, Stat, EmptyState, Spinner, SectionTitle, Badge } from '../components/ui'
import { RestTimer } from '../components/RestTimer'
import { NutritionCard } from '../components/Nutrition'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { listPlans, startSession, type Plan } from '../lib/workouts'
import { LogoMark } from '../components/Logo'

type Session = { id: string; name: string | null; started_at: string; completed_at: string | null; total_volume_kg: number }

export default function Dashboard() {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState<Plan[]>([])
  const [starting, setStarting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [welcome, setWelcome] = useState(true)
  const [week, setWeek] = useState({ sessions: 0, volume: 0 })
  const [totalWorkouts, setTotalWorkouts] = useState(0)
  const [recent, setRecent] = useState<Session[]>([])
  const [todayMeals, setTodayMeals] = useState({ count: 0, calories: 0 })
  const [water, setWater] = useState(0)
  const [points, setPoints] = useState(0)
  const [streak, setStreak] = useState({ current: 0, longest: 0 })
  const [latestWeight, setLatestWeight] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [awards, setAwards] = useState<{ code: string; name_ar: string; name_en: string; points: number; earned_at: string }[]>([])

  useEffect(() => {
    const id = setTimeout(() => setWelcome(false), 1400)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    if (!profile) return
    let alive = true
    ;(async () => {
      setLoading(true); setError('')
      // Watchdog: a request that never settles must not trap the page on "loading".
      const wd = setTimeout(() => { if (alive) setLoading(false) }, 12000)
      try {
      const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - 7)
      const today = new Date().toISOString().slice(0, 10)

      const planRes = await listPlans()
      setPlans(planRes.data)
      const [weekRes, totalRes, recentRes, mealsRes, waterRes, pointsRes, weightRes, streakRes] = await Promise.all([
        supabase.from('workout_sessions').select('id,total_volume_kg')
          .eq('owner_id', profile.id).eq('status', 'completed').gte('started_at', weekStart.toISOString()),
        supabase.from('workout_sessions').select('id', { count: 'exact', head: true })
          .eq('owner_id', profile.id).eq('status', 'completed'),
        supabase.from('workout_sessions').select('id,name,started_at,completed_at,total_volume_kg')
          .eq('owner_id', profile.id).eq('status', 'completed').order('started_at', { ascending: false }).limit(4),
        supabase.from('meals').select('id,meal_items(calories)').eq('owner_id', profile.id).eq('meal_date', today),
        supabase.from('water_logs').select('amount_ml').eq('owner_id', profile.id).eq('log_date', today),
        supabase.from('points_ledger').select('points').eq('user_id', profile.id),
        supabase.from('body_measurements').select('weight_kg').eq('owner_id', profile.id)
          .order('measured_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('member_streaks').select('current_streak,longest_streak').eq('user_id', profile.id).maybeSingle(),
      ])

      const firstError = weekRes.error || totalRes.error || recentRes.error || mealsRes.error || waterRes.error || pointsRes.error
      if (firstError) setError(firstError.message)

      setWeek({
        sessions: weekRes.data?.length ?? 0,
        volume: (weekRes.data ?? []).reduce((a, s: any) => a + Number(s.total_volume_kg || 0), 0),
      })
      setTotalWorkouts(totalRes.count ?? 0)
      setRecent((recentRes.data as Session[]) ?? [])
      setTodayMeals({
        count: mealsRes.data?.length ?? 0,
        calories: (mealsRes.data ?? []).reduce((a: number, m: any) =>
          a + (m.meal_items ?? []).reduce((b: number, i: any) => b + Number(i.calories || 0), 0), 0),
      })
      setWater((waterRes.data ?? []).reduce((a: number, w: any) => a + Number(w.amount_ml || 0), 0))
      setPoints((pointsRes.data ?? []).reduce((a: number, p: any) => a + Number(p.points || 0), 0))
      setStreak({
        current: Number((streakRes.data as any)?.current_streak ?? 0),
        longest: Number((streakRes.data as any)?.longest_streak ?? 0),
      })
      setLatestWeight(weightRes.data?.weight_kg ?? null)
      const { data: ach } = await supabase.from('user_achievements')
        .select('earned_at,achievements(code,name_ar,name_en,points)')
        .eq('user_id', profile.id).order('earned_at', { ascending: false })
      setAwards(((ach ?? []) as any[]).map((r) => ({ ...(r.achievements ?? {}), earned_at: r.earned_at })).filter((a) => a.code))
      } catch (e) {
        // A failed fetch must never leave the page on the loading state.
        if (alive) setError((e as Error)?.message || 'load failed')
      } finally {
        clearTimeout(wd)
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [profile, reloadKey])

  const motivations = [t('dash.motivation.1'), t('dash.motivation.2'), t('dash.motivation.3'), t('dash.motivation.4')]
  const line = motivations[new Date().getDate() % motivations.length]
  const firstName = (profile?.full_name || profile?.email || '').split(' ')[0]

  if (welcome) {
    return (
      <div className="fixed inset-0 z-[70] grid place-items-center bg-ink-950">
        <div className="flex flex-col items-center gap-4 anim-up">
          <div className="anim-float"><LogoMark size={72} /></div>
          <div className="font-display text-lg tracking-[0.3em] text-chrome">MY GYM</div>
          <div className="text-xs text-chrome-muted">{t('dash.welcome')}, {firstName}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="anim-up">
        <div className="kicker mb-1">{line}</div>
        <h1 className="font-display text-2xl font-700 text-chrome sm:text-3xl">
          {t('dash.hello')}, <span className="neon-text">{firstName || '—'}</span>
        </h1>
        <p className="mt-1 text-sm text-chrome-muted">{t('dash.subtitle')}</p>
      </div>

      {error && <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-xs text-red-200">{error}</div>}

      {loading ? <Spinner label={t('common.loading')} /> : (
        <>
          <div className="grid gap-4 stagger sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <Stat label={t('dash.week.sessions')} value={week.sessions} icon={<Flame className="h-4 w-4" />} />
            <Stat label={t('dash.total')} value={totalWorkouts} icon={<Dumbbell className="h-4 w-4" />} />
            <Stat label={t('dash.points')} value={points} icon={<Trophy className="h-4 w-4" />} tone="gold" />
            <Stat label={t('dash.streak')} value={streak.current} sub={`${t('dash.streak.best')}: ${streak.longest}`} icon={<Flame className="h-4 w-4" />} tone="gold" />
            <Stat label={t('dash.week.volume')} value={`${week.volume.toLocaleString()} kg`} icon={<Activity className="h-4 w-4" />} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Card className="card-pad">
                <SectionTitle kicker={t('dash.today')} title={plans.length ? plans[0].name : t('dash.today.none')} />
                {plans.length === 0 ? (
                  <>
                    <EmptyState title={t('wk.empty.plans')} body={t('wk.empty.plans.body')} icon={<CalendarDays className="h-5 w-5" />} />
                    <div className="mt-4"><Link to="/app/workouts" className="btn-primary btn-sm">{t('wk.newplan')} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" /></Link></div>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-chrome-muted">
                      {(plans[0].workout_plan_exercises ?? []).length} {t('wk.exercises')} · {(plans[0].workout_plan_exercises ?? []).reduce((a, i) => a + i.sets, 0)} {t('wk.sets')}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button className="btn-primary btn-sm" disabled={starting} onClick={async () => {
                        if (!profile) return
                        setStarting(true)
                        const { session, error } = await startSession(plans[0], profile.id)
                        setStarting(false)
                        if (error || !session) return
                        navigate(`/app/log/${session.id}`)
                      }}>
                        {starting ? t('common.loading') : t('dash.today.start')} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                      </button>
                      <Link to="/app/workouts" className="btn-ghost btn-sm">{t('wk.plans')}</Link>
                    </div>
                  </>
                )}
              </Card>

              <Card className="card-pad">
                <SectionTitle kicker={t('dash.recent')} title={t('dash.recent')} />
                {recent.length === 0 ? (
                  <EmptyState title={t('dash.recent.empty')} body={t('dash.today.hint')} icon={<Dumbbell className="h-5 w-5" />} />
                ) : (
                  <ul className="divide-y divide-white/5">
                    {recent.map((s) => (
                      <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                        <span className="text-chrome">{s.name || 'Workout'}</span>
                        <span className="text-xs text-chrome-faint">{new Date(s.started_at).toLocaleDateString()} · {Number(s.total_volume_kg)} kg</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <div className="space-y-4">
              <RestTimer />
              <NutritionCard onSaved={() => setReloadKey((k) => k + 1)} />
              <Card className="card-pad">
                <SectionTitle kicker={t('dash.progress')} title={latestWeight ? `${latestWeight} kg` : t('dash.progress.empty')} />
                <p className="text-xs text-chrome-muted">{latestWeight ? 'Latest recorded body weight' : t('dash.progress.empty')}</p>
              </Card>
              <Card className="card-pad">
                <SectionTitle kicker={t('dash.achievements')} title={String(awards.length)} />
                {awards.length === 0 ? (
                  <p className="text-xs text-chrome-muted">{t('dash.achievements.empty')}</p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {awards.map((a) => (
                      <li key={a.code} className="rounded-full border border-gold/35 bg-gold/10 px-2.5 py-1 text-[11px] text-gold">
                        {lang === 'ar' ? a.name_ar : a.name_en} · {a.points}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
