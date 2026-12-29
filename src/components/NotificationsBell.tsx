import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, Check } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

type Notif = { id: string; kind: string; title: string; body: string | null; read_at: string | null; created_at: string }

/** Real in-app notifications: rows written by database triggers (completed session,
 *  personal record) and read here. No placeholder items, no fake counts. */
export function NotificationsBell() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [items, setItems] = useState<Notif[]>([])
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    if (!profile) return
    const { data } = await supabase.from('notifications')
      .select('id,kind,title,body,read_at,created_at')
      .eq('user_id', profile.id).order('created_at', { ascending: false }).limit(20)
    setItems((data ?? []) as Notif[])
  }, [profile?.id])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const unread = items.filter((i) => !i.read_at).length

  async function markRead(id: string) {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id)
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, read_at: new Date().toISOString() } : i)))
  }

  async function markAll() {
    if (!profile || unread === 0) return
    await supabase.from('notifications').update({ read_at: new Date().toISOString() })
      .eq('user_id', profile.id).is('read_at', null)
    setItems((prev) => prev.map((i) => ({ ...i, read_at: i.read_at ?? new Date().toISOString() })))
  }

  return (
    <div className="relative" ref={box}>
      <button onClick={() => { setOpen((v) => !v); if (!open) void load() }} aria-label={t('notif.title')}
        className="relative grid h-9 w-9 place-items-center rounded-full border border-white/10 text-chrome-muted hover:text-neon">
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -end-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-neon px-1 text-[10px] font-bold text-ink-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute end-0 top-11 z-40 w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-white/10 bg-ink-950/95 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
            <span className="text-xs font-semibold text-chrome">{t('notif.title')}</span>
            {unread > 0 && (
              <button onClick={markAll} className="flex items-center gap-1 text-[11px] text-neon/90 hover:text-neon">
                <Check className="h-3 w-3" /> {t('notif.markAll')}
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-chrome-muted">{t('notif.empty')}</p>
          ) : (
            <ul className="max-h-80 divide-y divide-white/5 overflow-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button onClick={() => markRead(n.id)} className={`flex w-full flex-col gap-0.5 px-4 py-3 text-start hover:bg-white/[0.03] ${n.read_at ? 'opacity-60' : ''}`}>
                    <span className="flex items-center gap-2 text-xs font-semibold text-chrome">
                      {!n.read_at && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-neon" />}
                      {n.title}
                    </span>
                    {n.body && <span className="text-[11px] text-chrome-muted">{n.body}</span>}
                    <span className="text-[10px] text-chrome-faint">{new Date(n.created_at).toLocaleString()}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
