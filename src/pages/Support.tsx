import { useCallback, useEffect, useState } from 'react'
import { MessageSquarePlus, Send, ChevronLeft } from 'lucide-react'
import { Card, Button, Field, Input, EmptyState, Spinner, Badge, useToast } from '../components/ui'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { addReply, createTicket, listMyTickets, listReplies, type Reply, type Ticket } from '../lib/support'

export default function Support() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [open, setOpen] = useState<Ticket | null>(null)
  const [replies, setReplies] = useState<Reply[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [composing, setComposing] = useState(false)
  const [form, setForm] = useState({ subject: '', message: '', priority: 'normal' as Ticket['priority'] })
  const [body, setBody] = useState('')

  const load = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    const { data, error } = await listMyTickets(profile.id)
    if (error) toast('err', error.message)
    setTickets(data); setLoading(false)
  }, [profile?.id])

  useEffect(() => { void load() }, [load])

  async function openTicket(tk: Ticket) {
    setOpen(tk)
    const { data } = await listReplies(tk.id)
    setReplies(data)
  }

  async function submitNew() {
    if (!profile) return
    if (form.subject.trim().length < 3 || form.message.trim().length < 5) { toast('err', t('sup.required')); return }
    setBusy(true)
    const { data, error } = await createTicket(profile.id, form.subject.trim(), form.message.trim(), form.priority)
    setBusy(false)
    if (error) { toast('err', error.message); return }
    toast('ok', t('sup.created'))
    setComposing(false); setForm({ subject: '', message: '', priority: 'normal' })
    await load()
    if (data) void openTicket(data)
  }

  async function sendReply() {
    if (!open || !profile || body.trim().length < 1) return
    setBusy(true)
    const { error } = await addReply(open.id, profile.id, body.trim(), false)
    setBusy(false)
    if (error) { toast('err', error.message); return }
    setBody('')
    const { data } = await listReplies(open.id)
    setReplies(data)
  }

  const statusTone = (s: Ticket['status']) => (s === 'resolved' || s === 'closed' ? 'good' : s === 'in_progress' ? 'gold' : 'default')

  if (open) {
    return (
      <div className="space-y-4">
        <button onClick={() => { setOpen(null); setReplies([]) }} className="flex items-center gap-1 text-xs text-chrome-muted hover:text-chrome">
          <ChevronLeft className="h-4 w-4" /> {t('sup.back')}
        </button>
        <Card className="card-pad">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-700 text-chrome">{open.subject}</h1>
              <p className="mt-1 text-[11px] text-chrome-faint">{new Date(open.created_at).toLocaleString()}</p>
            </div>
            <Badge tone={statusTone(open.status) as 'default' | 'good' | 'gold'}>{t(`sup.status.${open.status}`)}</Badge>
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm text-chrome-muted">{open.message}</p>
        </Card>

        <div className="space-y-2">
          {replies.map((r) => (
            <div key={r.id} className={`rounded-2xl border px-4 py-3 text-sm ${r.is_admin ? 'border-neon/25 bg-neon/[0.06] text-chrome' : 'border-white/10 bg-white/[0.02] text-chrome-muted'}`}>
              <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-chrome-faint">
                <span>{r.is_admin ? t('sup.team') : t('sup.you')}</span>
                <span>{new Date(r.created_at).toLocaleString()}</span>
              </div>
              <p className="whitespace-pre-wrap">{r.body}</p>
            </div>
          ))}
        </div>

        <Card className="card-pad">
          <Field label={t('sup.reply')}>
            <textarea className="input min-h-[90px]" value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('sup.replyPh')} />
          </Field>
          <div className="mt-3 flex justify-end">
            <Button onClick={sendReply} loading={busy} disabled={!body.trim()}><Send className="h-4 w-4" /> {t('sup.send')}</Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('nav.support')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{t('sup.title')}</h1>
          <p className="mt-1 text-sm text-chrome-muted">{t('sup.subtitle')}</p>
        </div>
        <Button onClick={() => setComposing((v) => !v)}><MessageSquarePlus className="h-4 w-4" /> {t('sup.new')}</Button>
      </div>

      {composing && (
        <Card className="card-pad space-y-3">
          <Field label={t('sup.subject')}><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <Field label={t('sup.message')}>
            <textarea className="input min-h-[110px]" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </Field>
          <Field label={t('sup.priority')}>
            <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Ticket['priority'] })}>
              <option value="low">{t('sup.priority.low')}</option>
              <option value="normal">{t('sup.priority.normal')}</option>
              <option value="high">{t('sup.priority.high')}</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setComposing(false)}>{t('common.cancel')}</Button>
            <Button onClick={submitNew} loading={busy}>{t('sup.create')}</Button>
          </div>
        </Card>
      )}

      {loading ? <Spinner label={t('common.loading')} /> : tickets.length === 0 ? (
        <EmptyState title={t('sup.empty')} body={t('sup.emptyBody')} icon={<MessageSquarePlus className="h-5 w-5" />} />
      ) : (
        <div className="space-y-2">
          {tickets.map((tk) => (
            <button key={tk.id} onClick={() => openTicket(tk)} className="glass glass-hover flex w-full items-center justify-between gap-3 px-4 py-3 text-start">
              <span className="min-w-0">
                <span className="block truncate text-sm text-chrome">{tk.subject}</span>
                <span className="block text-[11px] text-chrome-faint">{new Date(tk.updated_at).toLocaleString()}</span>
              </span>
              <Badge tone={statusTone(tk.status) as 'default' | 'good' | 'gold'}>{t(`sup.status.${tk.status}`)}</Badge>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
