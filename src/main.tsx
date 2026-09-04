import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import i18n from './i18n'
import './index.css'

void i18n

// Avoid registering a service worker during `vite` dev.
// Old SW caches can cause a blank screen / stale UI after app changes.
if ('serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    void navigator.serviceWorker.getRegistrations().then((regs) => {
      void Promise.all(regs.map((r) => r.unregister()))
    })
    // Unregister alone leaves Cache Storage; wipe it so offline doesn't show a previous build.
    if ('caches' in window) {
      void caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    }
  } else {
    void import('virtual:pwa-register').then(({ registerSW }) => {
      // autoUpdate + immediate: while online, install the new precache and reload so offline matches it.
      registerSW({
        immediate: true,
        onRegisteredSW(swUrl, registration) {
          if (!registration) return

          const checkForUpdate = async () => {
            if (!navigator.onLine) return
            if (registration.installing) return
            try {
              const resp = await fetch(swUrl, {
                cache: 'no-store',
                headers: { 'cache-control': 'no-cache' },
              })
              if (resp?.status === 200) await registration.update()
            } catch {
              // Server offline / transient network — keep current cache.
            }
          }

          // Re-check when the tab is focused again (common after a deploy / rebuild).
          window.addEventListener('focus', () => {
            void checkForUpdate()
          })
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') void checkForUpdate()
          })

          // Also poll periodically for long-lived tabs.
          window.setInterval(() => {
            void checkForUpdate()
          }, 60 * 60 * 1000)
        },
      })
    })
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
