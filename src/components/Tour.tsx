import { useState } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

const STEPS = ['dash', 'library', 'plans', 'logging', 'timer'] as const

/** First-run tour: five short cards, skippable, never blocks navigation. */
export function Tour({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const { profile, refresh } = useAuth()
  const [step, setStep] = useState(0)

  async function finish() {
    if (profile) {
      await supabase.from('profiles')
        .update({ tour_completed: true, onboarding_completed: true })
        .eq('id', profile.id)
      await refresh()
    }
    onClose()
  }

  const key = STEPS[step]
  const last = step === STEPS.length - 1

  return (
    <div className="fixed inset-x-0 bottom-16 z-40 px-3 lg:bottom-6 lg:end-6 lg:start-auto lg:w-[380px] lg:px-0">
      <div className="glass border border-neon/20 p-4 shadow-2xl">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div>
            <div className="kicker mb-1">{t('tour.kicker')} {step + 1}/{STEPS.length}</div>
            <h3 className="font-display text-sm font-700 text-chrome">{t(`tour.${key}.title`)}</h3>
          </div>
          <button onClick={finish} className="text-chrome-faint hover:text-chrome" aria-label={t('tour.skip')}><X className="h-4 w-4" /></button>
        </div>
        <p className="text-xs leading-relaxed text-chrome-muted">{t(`tour.${key}.body`)}</p>
        <div className="mt-3 flex items-center justify-between">
          <button onClick={finish} className="text-[11px] text-chrome-faint hover:text-chrome">{t('tour.skip')}</button>
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, i) => (
              <span key={s} className={`h-1.5 w-1.5 rounded-full ${i === step ? 'bg-neon' : 'bg-white/20'}`} />
            ))}
            <button onClick={() => (last ? finish() : setStep((v) => v + 1))}
              className="ms-2 inline-flex items-center gap-1 rounded-lg bg-neon px-3 py-1.5 text-[11px] font-semibold text-ink-950">
              {last ? t('tour.done') : t('tour.next')} <ChevronLeft className="h-3 w-3 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
