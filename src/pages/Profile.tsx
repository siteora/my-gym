import { useEffect, useRef, useState } from 'react'
import { Camera, ShieldCheck } from 'lucide-react'
import { Card, Field, Input, Button, Spinner, SectionTitle } from '../components/ui'
import { useAuth } from '../lib/auth'
import { NotesSection } from '../components/Notes'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { useToast } from '../components/ui'

const GOALS = ['build_muscle', 'lose_fat', 'strength', 'endurance', 'general_health']

export default function Profile() {
  const { t, lang, setLang } = useI18n()
  const { profile, refresh } = useAuth()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({ full_name: '', age: '', height_cm: '', weight_kg: '', fitness_goal: '', language: lang })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (!profile) return
    setForm({
      full_name: profile.full_name ?? '',
      age: profile.age?.toString() ?? '',
      height_cm: profile.height_cm?.toString() ?? '',
      weight_kg: profile.weight_kg?.toString() ?? '',
      fitness_goal: profile.fitness_goal ?? '',
      language: profile.language,
    })
  }, [profile])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setBusy(true)
    const { error } = await supabase.from('profiles').update({
      full_name: form.full_name.trim() || null,
      age: form.age ? Number(form.age) : null,
      height_cm: form.height_cm ? Number(form.height_cm) : null,
      weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
      fitness_goal: form.fitness_goal || null,
      language: form.language as 'ar' | 'en',
    }).eq('id', profile.id)
    setBusy(false)
    if (error) { toast('err', error.message); return }
    await refresh()
    toast('ok', t('common.saved'))
  }

  const upload = async (file: File) => {
    if (!profile) return
    if (file.size > 5 * 1024 * 1024) { toast('err', 'Max 5 MB'); return }
    setUploading(true)
    const path = `${profile.id}/avatar-${Date.now()}.${file.name.split('.').pop()?.toLowerCase() || 'jpg'}`
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type })
    if (error) { toast('err', error.message); setUploading(false); return }
    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    const { error: upErr } = await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', profile.id)
    setUploading(false)
    if (upErr) { toast('err', upErr.message); return }
    await refresh(); toast('ok', t('common.saved'))
  }

  if (!profile) return <Spinner label={t('common.loading')} />

  return (
    <div className="space-y-6">
      <div>
        <div className="kicker mb-1">{t('profile.title')}</div>
        <h1 className="font-display text-2xl font-700 text-chrome">{t('profile.title')}</h1>
        <p className="mt-1 text-sm text-chrome-muted">{t('profile.subtitle')}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="card-pad text-center">
          <div className="relative mx-auto h-28 w-28">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="h-28 w-28 rounded-full object-cover ring-1 ring-neon/30" />
            ) : (
              <div className="grid h-28 w-28 place-items-center rounded-full border border-neon/25 bg-neon/10 font-display text-3xl text-neon">
                {(profile.full_name || profile.email || 'M').slice(0, 1).toUpperCase()}
              </div>
            )}
            <button onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -end-1 grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-ink-800 text-chrome-muted hover:text-neon">
              {uploading ? <span className="h-3 w-3 animate-spin rounded-full border border-neon border-t-transparent" /> : <Camera className="h-4 w-4" />}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f) }} />
          </div>
          <div className="mt-4 font-display text-base text-chrome">{profile.full_name || '—'}</div>
          <div className="text-xs text-chrome-faint">{profile.email}</div>
          <p className="mt-1 text-[10px] text-chrome-faint">{t('profile.avatar.hint')}</p>
          <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 text-start">
            <div className="flex items-center gap-2 text-[11px] text-chrome-muted"><ShieldCheck className="h-3.5 w-3.5 text-neon/80" /> {t('profile.security')}</div>
            <p className="mt-1 text-[10px] text-chrome-faint">{t('profile.security.body')}</p>
          </div>
          <div className="mt-3 text-[10px] text-chrome-faint">{t('profile.member.since')} {new Date(profile.created_at).toLocaleDateString()}</div>
        </Card>

        <Card className="card-pad">
          <SectionTitle title={t('profile.title')} />
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label={t('auth.fullname')} htmlFor="pname">
                <Input id="pname" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </Field>
            </div>
            <Field label={t('profile.age')} htmlFor="page">
              <Input id="page" type="number" min={10} max={100} value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
            </Field>
            <Field label={t('profile.height')} htmlFor="pheight">
              <Input id="pheight" type="number" step="0.1" value={form.height_cm} onChange={(e) => setForm({ ...form, height_cm: e.target.value })} />
            </Field>
            <Field label={t('profile.weight')} htmlFor="pweight">
              <Input id="pweight" type="number" step="0.1" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} />
            </Field>
            <Field label={t('profile.goal')} htmlFor="pgoal">
              <select id="pgoal" className="input" value={form.fitness_goal} onChange={(e) => setForm({ ...form, fitness_goal: e.target.value })}>
                <option value="">—</option>
                {GOALS.map((g) => <option key={g} value={g}>{t(`profile.goal.${g}`)}</option>)}
              </select>
            </Field>
            <Field label={t('settings.language')} htmlFor="plang">
              <select id="plang" className="input" value={form.language}
                onChange={(e) => { const v = e.target.value as 'ar' | 'en'; setForm({ ...form, language: v }); setLang(v) }}>
                <option value="ar">{t('common.arabic')}</option>
                <option value="en">{t('common.english')}</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" loading={busy}>{busy ? t('common.saving') : t('common.save')}</Button>
            </div>
          </form>
        </Card>
      </div>
          <NotesSection />
</div>
  )
}
