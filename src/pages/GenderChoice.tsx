import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dumbbell, Sparkles } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'

/** First sign-in only: the member picks their track. No skip, and the router enforces it. */
export default function GenderChoice() {
  const { t } = useI18n()
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState<'male' | 'female' | null>(null)
  const [err, setErr] = useState('')

  const choose = async (g: 'male' | 'female') => {
    setBusy(g); setErr('')
    const { error } = await supabase.rpc('set_my_gender', { p_gender: g })
    if (error) { setBusy(null); setErr(error.message); return }
    await refresh()
    navigate(g === 'female' ? '/app/exercises' : '/app', { replace: true })
  }

  return (
    <div className="min-h-screen px-5 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <div className="flex flex-col items-center text-center">
          <LogoMark size={46} />
          <div className="kicker mt-5">{t('gender.kicker')}</div>
          <h1 className="mt-1 font-display text-2xl font-700 text-chrome">{t('gender.title')}</h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-chrome-muted">{t('gender.body')}</p>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {(['male', 'female'] as const).map((g) => (
            <button key={g} onClick={() => choose(g)} disabled={busy !== null}
              className={`glass glass-hover flex flex-col items-start gap-3 p-5 text-start disabled:opacity-60 ${busy === g ? 'border-neon/40' : ''}`}>
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-neon/25 bg-neon/10 text-neon">
                {g === 'male' ? <Dumbbell className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
              </span>
              <span className="font-display text-base font-700 text-chrome">{t(g === 'male' ? 'gender.male' : 'gender.female')}</span>
              <span className="text-xs leading-relaxed text-chrome-muted">{t(g === 'male' ? 'gender.male.body' : 'gender.female.body')}</span>
            </button>
          ))}
        </div>

        {err && <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200">{err}</div>}
        <p className="mt-6 text-center text-[11px] text-chrome-faint">{t('gender.note')}</p>
      </div>
    </div>
  )
}
