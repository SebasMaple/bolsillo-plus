import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import i18n from './i18n'
import './index.css'

void i18n

if ('serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    registerSW({ immediate: true })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
