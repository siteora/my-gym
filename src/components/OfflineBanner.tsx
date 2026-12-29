import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { flushOutbox, isOnline, pendingCount, startOutbox, subscribeOutbox } from '../lib/offline'

/** Tells the member when they are offline and when what they logged is still waiting to send. */
export function OfflineBanner() {
  const { t } = useI18n()
  const [online, setOnline] = useState(isOnline())
  const [pending, setPending] = useState(pendingCount())

  useEffect(() => {
    startOutbox()
    const sync = () => { setOnline(isOnline()); setPending(pendingCount()) }
    const unsub = subscribeOutbox(sync)
    const up = () => { sync(); void flushOutbox().then(sync) }
    const down = () => sync()
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    sync()
    return () => { unsub(); window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])

  if (online && pending === 0) return null

  const text = !online
    ? (pending > 0 ? t('off.queued').replace('{n}', String(pending)) : t('off.offline'))
    : t('off.sending').replace('{n}', String(pending))

  return (
    <div className="fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-2" role="status" aria-live="polite">
      <div className="glass flex items-center gap-2 rounded-full border border-champagne/40 px-3 py-1.5 text-[11px] text-champagne">
        <span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-neon' : 'bg-champagne'}`} />
        {text}
      </div>
    </div>
  )
}
