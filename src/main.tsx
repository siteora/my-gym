import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

import './index.css'
import { I18nProvider } from './lib/i18n'
import { AuthProvider } from './lib/auth'
import { ToastProvider } from './components/ui'
import { ErrorBoundary, reportError } from './components/ErrorBoundary'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <AuthProvider>
        <ToastProvider>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  </React.StrictMode>,
)

// Uncaught failures outside React's tree still reach the admin error log.
window.addEventListener('error', (e) => {
  if (e?.message) void reportError(e.message, e.error?.stack)
})
window.addEventListener('unhandledrejection', (e) => {
  const r = e?.reason as { message?: string; stack?: string } | undefined
  void reportError(r?.message ?? String(e?.reason ?? 'unhandled rejection'), r?.stack)
})

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
  })
}
