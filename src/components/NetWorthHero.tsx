import { type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Amount } from './ui'

/** Ink-on-solid assets-vs-debts strip — stays in the card’s own palette. */
export function CompositionBar({
  assets,
  debts,
  compact,
}: {
  assets: number
  debts: number
  compact?: boolean
}) {
  const { t } = useTranslation()
  const safeAssets = Math.max(0, assets)
  const safeDebts = Math.max(0, debts)
  const total = safeAssets + safeDebts
  const assetPct = total > 0 ? (safeAssets / total) * 100 : 100
  const debtPct = total > 0 ? (safeDebts / total) * 100 : 0
  const [assetLabel, debtLabel] = pairedShares(assetPct, debtPct)

  // Same ink as the card text; depth via opacity only (no white/cyan clash).
  const assetFill = 'color-mix(in srgb, var(--solid-fg) 58%, transparent)'
  const debtFill = 'var(--solid-fg)'
  const trackFill = 'color-mix(in srgb, var(--solid-fg) 16%, transparent)'
  const gap = 'color-mix(in srgb, var(--solid) 70%, transparent)'

  return (
    <div>
      <div className={`flex items-center justify-between gap-2 ${compact ? 'mb-1.5' : 'mb-2'}`}>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
          <span className="h-2 w-2 rounded-full" style={{ background: assetFill }} aria-hidden />
          {t('dashboard.assets')}
          <span className="font-medium opacity-65 tabular">{assetLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
          <span className="font-medium opacity-65 tabular">{debtLabel}</span>
          {t('dashboard.debts')}
          <span className="h-2 w-2 rounded-full" style={{ background: debtFill }} aria-hidden />
        </span>
      </div>

      <div
        className={`flex overflow-hidden rounded-full ${compact ? 'h-2.5' : 'h-3.5'}`}
        style={{ background: trackFill }}
        role="img"
        aria-label={t('netWorth.compositionAria', {
          assets: assetLabel,
          debts: debtLabel,
        })}
      >
        <div
          className="h-full transition-[width] duration-500"
          style={{
            width: `${assetPct}%`,
            background: assetFill,
            boxShadow: assetPct > 0 && debtPct > 0 ? `inset -2px 0 0 ${gap}` : undefined,
          }}
        />
        <div
          className="h-full transition-[width] duration-500"
          style={{
            width: `${debtPct}%`,
            background: debtFill,
          }}
        />
      </div>
    </div>
  )
}

export function NetWorthMetrics({
  assets,
  debts,
  valueMode = 'money',
}: {
  assets: number
  debts: number
  valueMode?: 'money' | 'percent'
}) {
  const { t } = useTranslation()
  const total = Math.max(0, assets) + Math.max(0, debts)
  const assetPct = total > 0 ? (Math.max(0, assets) / total) * 100 : 100
  const debtPct = total > 0 ? (Math.max(0, debts) / total) * 100 : 0
  const [assetLabel, debtLabel] = pairedShares(assetPct, debtPct)

  return (
    <div className="grid grid-cols-2 gap-3">
      <Metric
        label={t('dashboard.assets')}
        tone="asset"
        value={
          valueMode === 'percent' ? (
            <span className="font-serif text-lg tabular">{assetLabel}</span>
          ) : (
            <Amount value={assets} className="text-lg" />
          )
        }
      />
      <Metric
        label={t('dashboard.debts')}
        tone="debt"
        value={
          valueMode === 'percent' ? (
            <span className="font-serif text-lg tabular">{debtLabel}</span>
          ) : (
            <Amount value={debts} className="text-lg" />
          )
        }
      />
    </div>
  )
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string
  value: ReactNode
  tone: 'asset' | 'debt'
}) {
  const assetFill = 'color-mix(in srgb, var(--solid-fg) 58%, transparent)'
  const debtFill = 'var(--solid-fg)'
  return (
    <div>
      <p className="mb-0.5 flex items-center gap-1.5 text-xs opacity-75">
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: tone === 'asset' ? assetFill : debtFill }}
          aria-hidden
        />
        {label}
      </p>
      {value}
    </div>
  )
}

/** Keep asset + debt labels summing to 100% (avoids 98% + 2.4%). */
export function pairedShares(assetPct: number, debtPct: number): [string, string] {
  if (!Number.isFinite(assetPct) || !Number.isFinite(debtPct)) return ['0%', '0%']
  const debtRounded = Math.round(debtPct * 10) / 10
  const assetRounded = Math.round((100 - debtRounded) * 10) / 10
  return [formatShare(assetRounded), formatShare(debtRounded)]
}

export function formatShare(pct: number): string {
  if (!Number.isFinite(pct)) return '0%'
  if (pct > 0 && pct < 0.1) return '<0.1%'
  if (Number.isInteger(pct) || pct >= 10) return `${Math.round(pct)}%`
  return `${pct.toFixed(1)}%`
}
