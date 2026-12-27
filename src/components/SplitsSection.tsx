import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, Eye, Plus } from 'lucide-react'
import { Badge, Button, Card, useToast } from './ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { muscleText } from '../lib/labels'
import { createSplit, forkSplit, listSplits, type SplitTemplate } from '../lib/splits'

/** Workout splits & training programs, shown above the exercise categories. */
export default function SplitsSection() {
  const { profile } = useAuth()
  const { t, lang } = useI18n()
  const toast = useToast()
  const nav = useNavigate()
  const [rows, setRows] = useState<SplitTemplate[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await listSplits(profile?.id, profile?.gender ?? 'male', profile?.role === 'admin')
    setRows(data)
    setLoading(false)
  }, [profile?.id, profile?.gender, profile?.role])

  useEffect(() => { load() }, [load])

  const isAdmin = profile?.role === 'admin'
  const name = (s: SplitTemplate) => (lang === 'ar' ? s.name_ar : s.name_en)
  const summary = (s: SplitTemplate) => (lang === 'ar' ? s.summary_ar : s.summary_en)

  const customize = async (s: SplitTemplate) => {
    if (!profile) return
    const { data, error } = await forkSplit(s, profile.id)
    if (error || !data) { toast('err', error?.message ?? t('sp.error')); return }
    toast('ok', t('sp.copied'))
    nav(`/app/splits/${data.id}`)
  }

  const addTemplate = async (audience: 'male' | 'female') => {
    const { data, error } = await createSplit(audience)
    if (error || !data) { toast('err', error?.message ?? t('sp.error')); return }
    nav(`/app/splits/${data.id}`)
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="kicker mb-1">{t('sp.kicker')}</div>
          <h2 className="font-display text-lg font-700 text-chrome">{t('sp.title')}</h2>
          <p className="mt-1 text-xs text-chrome-muted">{t('sp.subtitle')}</p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => addTemplate('male')}><Plus className="h-4 w-4" /> {t('sp.new')} · {t('sp.audience.male')}</Button>
            <Button variant="ghost" onClick={() => addTemplate('female')}><Plus className="h-4 w-4" /> {t('sp.new')} · {t('sp.audience.female')}</Button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="glass h-48 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {rows.map((s) => {
            const train = s.days.filter((d) => d.kind === 'train')
            const rest = s.days.filter((d) => d.kind === 'rest')
            return (
              <div key={s.id} className="glass glass-hover flex flex-col overflow-hidden p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-sm font-700 leading-snug text-chrome">{name(s)}</h3>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {s.is_shared && <Badge tone="default">{t(`sp.audience.${s.audience}`)}</Badge>}
                    {!s.is_shared && <Badge tone="gold">{t('sp.mine')}</Badge>}
                  </div>
                </div>
                {summary(s) && (
                  <p className="mt-2 text-[11px] leading-relaxed text-chrome-muted" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {summary(s)}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1">
                  {s.focus.slice(0, 5).map((m) => <Badge key={m}>{muscleText(m, lang)}</Badge>)}
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  {s.days.map((d) => (
                    <span
                      key={d.day}
                      title={lang === 'ar' ? d.ar : d.en}
                      className={`h-1.5 flex-1 rounded-full ${d.kind === 'rest' ? 'bg-white/10' : 'bg-neon/70'}`}
                    />
                  ))}
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-chrome-faint">
                  <span>{train.length} {t('sp.train.days')}</span>
                  <span>{rest.length} {t('sp.rest.days')}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {s.days.filter((d) => d.kind === 'train').slice(0, 4).map((d) => (
                    <span key={d.day} className="rounded-md border border-white/[0.08] px-1.5 py-0.5 text-[10px] text-chrome-muted">
                      {lang === 'ar' ? d.ar : d.en}
                    </span>
                  ))}
                </div>

                <div className="mt-auto flex items-center gap-2 pt-4">
                  <Button onClick={() => nav(`/app/splits/${s.slug}`)} className="flex-1 !px-2 !text-[11px]">
                    <Eye className="h-3.5 w-3.5" /> {t('sp.view')}
                  </Button>
                  <Button variant="ghost" onClick={() => customize(s)} className="flex-1 !px-2 !text-[11px]">
                    <Copy className="h-3.5 w-3.5" /> {t('sp.customize')}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <p className="text-[10px] leading-relaxed text-chrome-faint">{t('sp.disclaimer')}</p>
    </section>
  )
}
