import { useCallback, useEffect, useState } from 'react'
import { NotebookPen, Trash2, Plus } from 'lucide-react'
import { Card, Button, Field, Input, EmptyState, useToast } from './ui'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

type Note = { id: string; title: string; body: string; entity_type: string | null; created_at: string }

/** Private notes. Rows live in personal_notes, readable and writable only by their owner. */
export function NotesSection() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const [notes, setNotes] = useState<Note[]>([])
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ title: '', body: '' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!profile) return
    const { data } = await supabase.from('personal_notes')
      .select('id,title,body,entity_type,created_at').eq('owner_id', profile.id)
      .order('created_at', { ascending: false }).limit(50)
    setNotes((data ?? []) as Note[])
  }, [profile?.id])

  useEffect(() => { void load() }, [load])

  async function save() {
    if (!profile || form.body.trim().length < 2) { toast('err', t('note.required')); return }
    setBusy(true)
    const { error } = await supabase.from('personal_notes').insert({
      owner_id: profile.id, entity_type: 'general', entity_id: null,
      title: form.title.trim() || t('note.untitled'), body: form.body.trim(),
    })
    setBusy(false)
    if (error) { toast('err', error.message); return }
    setForm({ title: '', body: '' }); setOpen(false)
    toast('ok', t('common.saved'))
    await load()
  }

  async function remove(id: string) {
    const { error } = await supabase.from('personal_notes').delete().eq('id', id)
    if (error) { toast('err', error.message); return }
    await load()
  }

  return (
    <Card className="card-pad">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('note.title')}</div>
          <p className="text-xs text-chrome-muted">{t('note.subtitle')}</p>
        </div>
        <Button onClick={() => setOpen((v) => !v)}><Plus className="h-4 w-4" /> {t('note.new')}</Button>
      </div>

      {open && (
        <div className="mt-3 space-y-2">
          <Field label={t('note.heading')}><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label={t('note.body')}>
            <textarea className="input min-h-[80px]" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={save} loading={busy}>{t('common.save')}</Button>
          </div>
        </div>
      )}

      {notes.length === 0 ? (
        <div className="mt-3"><EmptyState title={t('note.empty')} icon={<NotebookPen className="h-5 w-5" />} /></div>
      ) : (
        <ul className="mt-3 space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-chrome">{n.title}</div>
                  <p className="mt-0.5 whitespace-pre-wrap text-[11px] text-chrome-muted">{n.body}</p>
                  <div className="mt-1 text-[10px] text-chrome-faint">{new Date(n.created_at).toLocaleString()}</div>
                </div>
                <button onClick={() => remove(n.id)} className="shrink-0 text-chrome-faint hover:text-red-300" aria-label={t('common.delete')}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
