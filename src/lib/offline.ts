// Offline outbox: writes made without a connection are kept on the device and
// sent when it comes back. Every queued row carries a client_id, so a retry
// after a dropped response cannot create a duplicate.
import { supabase } from './supabase'

export type OutboxTable = 'meals' | 'water_logs' | 'meal_items' | 'workout_sets'

type Queued = { id: string; table: OutboxTable; rows: Record<string, unknown>[]; at: number }

const KEY = 'mygym.outbox'
const listeners = new Set<() => void>()

function read(): Queued[] {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as Queued[]) : []
  } catch { return [] }
}

function write(items: Queued[]) {
  try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* storage full or blocked */ }
  listeners.forEach((fn) => fn())
}

export function subscribeOutbox(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export function pendingCount() {
  return read().length
}

export function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false
}

/** A failure that means "the request never reached the server", not "the server said no". */
export function isNetworkError(error: unknown) {
  if (!isOnline()) return true
  const e = error as { message?: string; name?: string; status?: number } | null
  if (!e) return false
  if (e.status && e.status > 0) return false
  const msg = (e.message ?? '').toLowerCase()
  return e.name === 'TypeError' || msg.includes('failed to fetch') || msg.includes('networkerror')
    || msg.includes('network request failed') || msg.includes('load failed') || msg.includes('fetch failed')
}

export function newClientId() {
  const c = globalThis.crypto as Crypto | undefined
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  return 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
}

export function enqueue(table: OutboxTable, rows: Record<string, unknown>[]) {
  const stamped = rows.map((r) => ({ ...r, client_id: (r.client_id as string) ?? newClientId() }))
  const items = read()
  items.push({ id: newClientId(), table, rows: stamped, at: Date.now() })
  write(items)
  return stamped
}

let flushing = false

/** Send everything waiting. Stops at the first failure so order is kept. */
export async function flushOutbox(): Promise<{ sent: number; left: number }> {
  if (flushing || !isOnline()) return { sent: 0, left: pendingCount() }
  const items = read()
  if (!items.length) return { sent: 0, left: 0 }
  flushing = true
  let sent = 0
  try {
    for (const item of items) {
      const { error } = await supabase.from(item.table).upsert(item.rows, { onConflict: 'client_id', ignoreDuplicates: true })
      if (error) {
        if (isNetworkError(error)) break
        // The server rejected it: dropping the item would lose the entry silently,
        // so keep it and let the member see it in the pending banner.
        if (import.meta.env.DEV) console.warn('outbox item rejected', item.table, error.message)
        continue
      }
      sent += 1
      write(read().filter((q) => q.id !== item.id))
    }
  } finally { flushing = false }
  return { sent, left: pendingCount() }
}

let started = false

/** Flush on start-up and whenever the device comes back online. */
export function startOutbox() {
  if (started) return
  started = true
  window.addEventListener('online', () => { void flushOutbox() })
  void flushOutbox()
}
