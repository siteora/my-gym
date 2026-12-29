import { Component, type ErrorInfo, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'

/** Report a client-side failure to technical_errors so the admin can see it.
 *  Never throws: a failing reporter must not break the fallback screen. */
export async function reportError(message: string, stack?: string | null) {
  try {
    const { data } = await supabase.auth.getSession()
    await supabase.from('technical_errors').insert({
      user_id: data.session?.user.id ?? null,
      message: String(message).slice(0, 2000),
      stack: (stack ?? '').slice(0, 6000) || null,
      url: location.href.slice(0, 500),
      user_agent: navigator.userAgent.slice(0, 300),
    })
  } catch {
    /* swallow: reporting must never cascade */
  }
}

type Props = { children: ReactNode }
type State = { failed: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    void reportError(error.message, `${error.stack ?? ''}\n${info.componentStack ?? ''}`)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="glass max-w-sm p-8 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-white/10 text-neon">!</div>
          <h1 className="font-display text-lg font-700 text-chrome">حدث خطأ غير متوقع</h1>
          <p className="mt-2 text-sm text-chrome-muted">
            سُجّل الخطأ وأصبح مرئيًا للإدارة. جرّب إعادة تحميل الصفحة.
          </p>
          <p className="mt-2 text-xs text-chrome-faint">Something went wrong. The error was recorded. Try reloading.</p>
          <div className="mt-5 flex gap-2">
            <button className="btn btn-primary flex-1" onClick={() => location.reload()}>إعادة التحميل</button>
            <button className="btn btn-ghost flex-1" onClick={() => { location.hash = '/'; location.reload() }}>الرئيسية</button>
          </div>
        </div>
      </div>
    )
  }
}
