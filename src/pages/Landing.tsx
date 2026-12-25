import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Dumbbell, Apple, TrendingUp, ShieldCheck, Lock, Smartphone, Languages } from 'lucide-react'
import { Logo, LogoMark } from '../components/Logo'
import { useI18n } from '../lib/i18n'

export default function Landing() {
  const { t, lang, dir, setLang } = useI18n()
  const Arrow = dir === 'rtl' ? ArrowLeft : ArrowRight

  return (
    <div className="relative overflow-hidden">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6">
        <Logo size={34} />
        <div className="flex items-center gap-2">
          <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            className="btn-ghost btn-sm" aria-label="language">
            <Languages className="h-3.5 w-3.5" /> {lang === 'ar' ? 'EN' : 'ع'}
          </button>
          <Link to="/login" className="btn-ghost btn-sm">{t('landing.cta')}</Link>
          <Link to="/register" className="btn-primary btn-sm">{t('landing.cta2')}</Link>
        </div>
      </header>

      <section className="relative mx-auto w-full max-w-6xl px-5 pb-16 pt-10 sm:pt-16">
        <div className="pointer-events-none absolute -top-24 end-0 h-[420px] w-[420px] rounded-full bg-neon/10 blur-[110px] anim-glow" />
        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="anim-up">
            <div className="kicker mb-4">{t('landing.hero.kicker')}</div>
            <h1 className="font-display text-[40px] font-800 leading-[1.05] tracking-tight text-chrome sm:text-6xl">
              {t('landing.hero.title')}
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-chrome-muted">{t('landing.hero.body')}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/login" className="btn-primary">
                {t('landing.cta')} <Arrow className="h-4 w-4" />
              </Link>
              <Link to="/register" className="btn-ghost">{t('landing.cta2')}</Link>
            </div>
            <p className="mt-6 flex items-center gap-2 text-xs text-chrome-faint">
              <Lock className="h-3.5 w-3.5 text-neon/70" /> {t('landing.hero.note')}
            </p>
          </div>

          <div className="relative anim-float">
            <div className="glass relative overflow-hidden p-7">
              <div className="absolute -end-16 -top-16 h-48 w-48 rounded-full bg-neon/[0.15] blur-3xl" />
              <LogoMark size={64} />
              <div className="mt-6 space-y-3">
                {[
                  { k: t('landing.stat1'), v: 'RLS' },
                  { k: t('landing.stat2'), v: '2FA' },
                  { k: t('landing.stat3'), v: 'AR / EN' },
                ].map((row) => (
                  <div key={row.k} className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3">
                    <span className="text-xs text-chrome-muted">{row.k}</span>
                    <span className="font-display text-xs tracking-[0.18em] text-neon">{row.v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <div className="kicker mb-2">{t('landing.features.kicker')}</div>
        <h2 className="font-display text-2xl font-700 text-chrome sm:text-3xl">{t('landing.features.title')}</h2>
        <div className="mt-8 grid gap-4 stagger sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: <Dumbbell className="h-5 w-5" />, t: t('landing.f1.title'), b: t('landing.f1.body') },
            { icon: <Apple className="h-5 w-5" />, t: t('landing.f2.title'), b: t('landing.f2.body') },
            { icon: <TrendingUp className="h-5 w-5" />, t: t('landing.f3.title'), b: t('landing.f3.body') },
            { icon: <ShieldCheck className="h-5 w-5" />, t: t('landing.f4.title'), b: t('landing.f4.body') },
          ].map((f) => (
            <div key={f.t} className="glass glass-hover card-pad">
              <div className="mb-4 inline-flex rounded-xl border border-neon/20 bg-neon/10 p-2.5 text-neon">{f.icon}</div>
              <h3 className="font-display text-base font-600 text-chrome">{f.t}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-chrome-muted">{f.b}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <div className="glass grid gap-8 p-8 sm:p-12 lg:grid-cols-2">
          <div>
            <div className="kicker mb-3">{t('landing.about.kicker')}</div>
            <h2 className="font-display text-2xl font-700 text-chrome sm:text-3xl">{t('landing.about.title')}</h2>
            <p className="mt-4 text-sm leading-relaxed text-chrome-muted">{t('landing.about.body')}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-chrome-muted"><Smartphone className="h-3.5 w-3.5" /> PWA</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-chrome-muted"><Languages className="h-3.5 w-3.5" /> RTL / LTR</span>
            </div>
          </div>
          <div className="space-y-3">
            {[
              { q: t('landing.faq.q1'), a: t('landing.faq.a1') },
              { q: t('landing.faq.q2'), a: t('landing.faq.a2') },
              { q: t('landing.faq.q3'), a: t('landing.faq.a3') },
            ].map((f) => (
              <div key={f.q} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="text-sm font-medium text-chrome">{f.q}</div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-chrome-muted">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-5 py-10">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/5 pt-6 sm:flex-row">
          <div className="flex items-center gap-2 text-xs text-chrome-faint">
            <LogoMark size={20} glow={false} /> MY GYM — {t('landing.footer.rights')} © {new Date().getFullYear()}
          </div>
          <div className="flex gap-4 text-xs text-chrome-faint">
            <Link to="/legal/terms" className="hover:text-chrome">{t('legal.terms')}</Link>
            <Link to="/legal/privacy" className="hover:text-chrome">{t('legal.privacy')}</Link>
            <Link to="/legal/cookies" className="hover:text-chrome">{t('legal.cookies')}</Link>
          </div>
        </div>
        <div className="mt-4 text-center text-[11px] text-chrome-faint">
          <a href="https://github.com/kinetic-place/exercises-db" target="_blank" rel="noopener" className="hover:text-chrome">{t('ex.credit')}</a>
        </div>
      </footer>
    </div>
  )
}
