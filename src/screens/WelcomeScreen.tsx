import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ensureLocalUser } from '../data/repo'
import { useAuth } from '../state/AppProvider'
import { isCloudEnabled } from '../data/supabase'

/**
 * Landing screen shown every time the app opens before the user logs in.
 * Presents the value proposition and two clear paths: sign-in/up (cloud)
 * or local-only mode. Once the user authenticates the router redirects away.
 */
export function WelcomeScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { refreshAuth } = useAuth()

  // Creates a local-only user and goes straight into the app.
  async function useLocally() {
    await ensureLocalUser()
    await refreshAuth()
    navigate('/', { replace: true })
  }

  return (
    <div className="flex min-h-[100dvh] flex-col px-6 pb-[calc(40px+var(--safe-bottom))] pt-[calc(40px+var(--safe-top))] mx-auto w-full max-w-xl">

      {/* ── Brand chip ───────────────────────────────────── */}
      <p className="text-xs font-bold tracking-[0.22em] text-teal">BOLSILLO+</p>

      {/* ── Hero illustration ────────────────────────────── */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        <HeroIllustration />

        {/* ── Headlines ─────────────────────────────────── */}
        <div className="text-center">
          <h1 className="font-serif text-4xl leading-tight">{t('welcome.headline')}</h1>
          <p className="mt-3 text-sm text-muted">{t('welcome.sub')}</p>
        </div>

        {/* ── Feature pills ─────────────────────────────── */}
        <div className="flex flex-wrap justify-center gap-2">
          {(['welcome.feat1', 'welcome.feat2', 'welcome.feat3'] as const).map((key) => (
            <span
              key={key}
              className="rounded-full border border-line bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-muted"
            >
              {t(key)}
            </span>
          ))}
        </div>
      </div>

      {/* ── CTAs ─────────────────────────────────────────── */}
      <div className="mt-8 grid gap-3">
        {isCloudEnabled ? (
          <>
            {/* Primary: sign in to existing account */}
            <button
              type="button"
              onClick={() => navigate('/login?tab=signin')}
              className="w-full rounded-2xl bg-teal py-4 text-base font-semibold text-[var(--bg)] shadow-card active:scale-[0.98] transition-transform"
            >
              {t('auth.signIn')}
            </button>

            {/* Secondary: create new cloud account */}
            <button
              type="button"
              onClick={() => navigate('/login?tab=signup')}
              className="w-full rounded-2xl border-2 border-teal py-3.5 text-base font-semibold text-teal active:scale-[0.98] transition-transform"
            >
              {t('auth.signUp')}
            </button>

            {/* Tertiary: local mode */}
            <button
              type="button"
              onClick={() => void useLocally()}
              className="w-full rounded-2xl border border-line py-3 text-sm font-medium text-muted active:scale-[0.98] transition-transform"
            >
              {t('auth.local')}
            </button>
          </>
        ) : (
          /* Cloud not configured: local-only is the only option */
          <>
            <button
              type="button"
              onClick={() => void useLocally()}
              className="w-full rounded-2xl bg-teal py-4 text-base font-semibold text-[var(--bg)] shadow-card active:scale-[0.98] transition-transform"
            >
              {t('welcome.ctaLocal')}
            </button>
            <p className="text-center text-xs text-muted">{t('auth.localHint')}</p>
          </>
        )}
      </div>
    </div>
  )
}

/** SVG illustration: two phones sharing a coin — shared finances metaphor. */
function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 200 160"
      width="200"
      height="160"
      fill="none"
      aria-hidden
    >
      {/* Left phone */}
      <rect x="16" y="28" width="58" height="104" rx="10" fill="var(--bg-elevated)" stroke="var(--teal)" strokeWidth="2.5" />
      <rect x="30" y="44" width="30" height="4" rx="2" fill="var(--teal-soft)" />
      <rect x="26" y="56" width="38" height="3" rx="1.5" fill="var(--line)" />
      <rect x="26" y="64" width="28" height="3" rx="1.5" fill="var(--line)" />
      <rect x="26" y="76" width="38" height="20" rx="4" fill="var(--teal-soft)" />
      <text x="45" y="91" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--teal)">$</text>
      <rect x="28" y="104" width="16" height="3" rx="1.5" fill="var(--line)" />
      <rect x="28" y="112" width="20" height="3" rx="1.5" fill="var(--line)" />
      {/* Notch */}
      <rect x="36" y="26" width="18" height="5" rx="2.5" fill="var(--bg-elevated)" />

      {/* Right phone */}
      <rect x="126" y="28" width="58" height="104" rx="10" fill="var(--bg-elevated)" stroke="var(--teal)" strokeWidth="2.5" />
      <rect x="140" y="44" width="30" height="4" rx="2" fill="var(--teal-soft)" />
      <rect x="136" y="56" width="38" height="3" rx="1.5" fill="var(--line)" />
      <rect x="136" y="64" width="28" height="3" rx="1.5" fill="var(--line)" />
      <rect x="136" y="76" width="38" height="20" rx="4" fill="var(--teal-soft)" />
      <text x="155" y="91" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--teal)">$</text>
      <rect x="138" y="104" width="16" height="3" rx="1.5" fill="var(--line)" />
      <rect x="138" y="112" width="20" height="3" rx="1.5" fill="var(--line)" />
      {/* Notch */}
      <rect x="146" y="26" width="18" height="5" rx="2.5" fill="var(--bg-elevated)" />

      {/* Connecting arc with coin */}
      <path d="M74 80 Q100 60 126 80" stroke="var(--gold)" strokeWidth="2" strokeDasharray="4 3" />
      <circle cx="100" cy="64" r="16" fill="var(--gold)" opacity="0.95" />
      <text x="100" y="69" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1c2421">$</text>
    </svg>
  )
}
