import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { cardFaceGradient, BankMark, CardBrandMark } from './BrandMark'
import { DetailChevron } from './DetailChevron'
import { OwnerBadge } from './OwnerBadge'
import { TrophyIcon } from './TrophyIcon'
import { Amount, Card } from './ui'
import { formatLastFour } from '../domain/money'
import type { CardsView } from '../lib/cardsView'
import type { CardBrand, CardKind, Membership } from '../domain/types'

type UsageInfo = {
  uses: number
  required: number
  status: string
}

/** ISO/IEC 7810 ID-1 — same proportions as a physical credit card. */
const CARD_RATIO = '1.586 / 1'

/**
 * Plastic-card face: fixed credit-card proportions, bank tint over a dark
 * base so foreground text/bars stay readable on every brand color.
 */
export function CardFace({
  name,
  bank,
  brand,
  kind,
  lastFour,
  debt,
  available,
  creditLimit,
  usage,
  detailChevron = false,
  ownerUserId,
  memberships,
}: {
  name: string
  bank: string
  brand: CardBrand | null
  kind: CardKind
  lastFour: string | null
  debt: number | null
  available: number | null
  creditLimit?: number | null
  usage: UsageInfo | null
  detailChevron?: boolean
  ownerUserId?: string | null
  memberships?: Membership[]
}) {
  const { t } = useTranslation()
  const { start, mid, end, midStop, endStop, veil } = cardFaceGradient(bank)
  const pan = formatLastFour(lastFour)
  const hasUsage = !!usage && usage.required > 0
  const usageWidth = hasUsage
    ? Math.min(100, Math.round((usage.uses / Math.max(usage.required, 1)) * 100))
    : 0
  const barColor =
    usage?.status === 'ok'
      ? '#3DDC97'
      : usage?.status === 'risk' || usage?.status === 'missed'
        ? '#FF6B6B'
        : '#F0C040'
  const usedPct =
    creditLimit != null && creditLimit > 0 && debt != null
      ? Math.min(100, Math.round((debt / creditLimit) * 100))
      : null

  return (
    <div
      className="relative w-full overflow-hidden rounded-[1.15rem] shadow-card transition duration-200 ease-out sm:rounded-3xl lg:hover:-translate-y-0.5 lg:hover:shadow-lg"
      style={{
        aspectRatio: CARD_RATIO,
        color: '#fff',
        background: `linear-gradient(155deg, ${start} 0%, ${mid} ${midStop}, ${end} ${endStop})`,
      }}
    >
      <div
        className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full opacity-20"
        style={{ background: '#fff' }}
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-0" style={{ background: veil }} aria-hidden />

      <div className="relative flex h-full flex-col p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <BankMark bank={bank} size={26} />
            <ChipMark />
          </div>
          <div className="flex items-center gap-1.5">
            {hasUsage && usage.status === 'ok' ? (
              <span
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                style={{ color: '#0b3d2e', background: '#3DDC97' }}
                title={t('accounts.status.ok')}
              >
                <TrophyIcon size={11} />
                {t('accounts.status.ok')}
              </span>
            ) : null}
            {kind === 'credit' || brand ? <CardBrandMark brand={brand} size={26} /> : null}
            {detailChevron ? (
              <span
                className="hidden h-7 w-7 items-center justify-center rounded-full lg:flex"
                style={{ background: 'rgba(255,255,255,0.18)' }}
                aria-hidden
              >
                <DetailChevron size={14} />
              </span>
            ) : null}
          </div>
        </div>

        <p className="mt-3 font-serif text-[0.95rem] tracking-[0.28em] tabular text-white sm:mt-4 sm:text-lg">
          {pan ?? '••••'}
        </p>

        <div className="mt-2 flex min-w-0 items-end justify-between gap-2 sm:mt-3">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="truncate text-sm font-semibold leading-tight text-white sm:text-base">
                {name}
              </p>
              {memberships ? (
                <OwnerBadge
                  ownerUserId={ownerUserId ?? null}
                  memberships={memberships}
                  size={18}
                  showName={false}
                  variant="onDark"
                  className="shrink-0"
                />
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-[11px] font-medium text-white/70 sm:text-xs">
              {bank}
              {' · '}
              {t(kind === 'credit' ? 'accounts.credit' : 'accounts.debit')}
            </p>
          </div>
          {debt != null ? (
            <Amount value={debt} className="shrink-0 text-base font-semibold text-white sm:text-xl" />
          ) : null}
        </div>

        <div className="mt-auto rounded-xl bg-black/35 px-2.5 py-2 backdrop-blur-[2px] sm:rounded-2xl sm:px-3 sm:py-2.5">
          {available != null ? (
            <p className="text-[11px] font-medium text-white/75 sm:text-xs">
              {t('accounts.available')}:{' '}
              <span className="font-semibold text-white">
                <Amount value={available} />
              </span>
              {usedPct != null ? (
                <span className="text-white/60">
                  {' · '}
                  {t('accounts.usedPct', { pct: usedPct })}
                </span>
              ) : null}
            </p>
          ) : null}

          {hasUsage ? (
            <>
              <div
                className={`h-1.5 overflow-hidden rounded-full bg-white/25 ${available != null ? 'mt-1.5' : ''}`}
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: `${usageWidth}%`, background: barColor }}
                />
              </div>
              <p className="mt-1 text-[11px] font-medium text-white/80 sm:text-xs">
                {t(`accounts.status.${usage.status}`)} ·{' '}
                {t('accounts.usage', { uses: usage.uses, required: usage.required })}
              </p>
            </>
          ) : (
            <p className="text-[11px] font-medium text-white/70 sm:text-xs">
              {t('accounts.usageNone')}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

/** Compact list row — denser scan when you have many cards. */
export function CardListRow({
  name,
  bank,
  brand,
  kind,
  lastFour,
  debt,
  available,
  usage,
  detailChevron = false,
  hideValues = false,
  ownerUserId,
  memberships,
}: {
  name: string
  bank: string
  brand: CardBrand | null
  kind: CardKind
  lastFour: string | null
  debt: number | null
  available: number | null
  usage: UsageInfo | null
  detailChevron?: boolean
  hideValues?: boolean
  ownerUserId?: string | null
  memberships?: Membership[]
}) {
  const { t } = useTranslation()
  const hasUsage = !!usage && usage.required > 0
  const usageWidth = hasUsage
    ? Math.min(100, Math.round((usage.uses / Math.max(usage.required, 1)) * 100))
    : 0
  const barColor =
    usage?.status === 'ok'
      ? 'var(--ok)'
      : usage?.status === 'risk' || usage?.status === 'missed'
        ? 'var(--danger)'
        : 'var(--gold)'
  const statusColor =
    usage?.status === 'ok'
      ? 'var(--ok)'
      : usage?.status === 'risk' || usage?.status === 'missed'
        ? 'var(--danger)'
        : 'var(--ink-muted)'
  const hasMoney = debt != null || available != null
  const last4 = formatLastFour(lastFour)

  return (
    <Card>
      <div className="flex items-start gap-3">
        <div className="flex shrink-0 items-center gap-1 pt-0.5">
          <BankMark bank={bank} />
          {kind === 'credit' || brand ? <CardBrandMark brand={brand} /> : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex min-w-0 items-center gap-1.5 font-semibold leading-tight">
                <span className="truncate">{name}</span>
                {memberships ? (
                  <OwnerBadge
                    ownerUserId={ownerUserId ?? null}
                    memberships={memberships}
                    size={18}
                    showName={false}
                    className="shrink-0"
                  />
                ) : null}
              </p>
              <p className="mt-0.5 truncate text-sm text-muted">
                {bank}
                {last4 ? ` · ${last4}` : ''}
                {' · '}
                {t(kind === 'credit' ? 'accounts.credit' : 'accounts.debit')}
              </p>
            </div>

            <div className="flex shrink-0 items-start gap-2">
              {hasMoney ? (
                <div className="text-right tabular">
                  {debt != null ? (
                    <Amount value={debt} hidden={hideValues} className="text-lg font-semibold leading-tight" />
                  ) : null}
                  {available != null ? (
                    <p className="mt-0.5 text-xs leading-tight text-muted">
                      {t('accounts.available')}{' '}
                      <Amount value={available} hidden={hideValues} className="font-medium" />
                    </p>
                  ) : null}
                </div>
              ) : null}
              {detailChevron ? (
                <span
                  className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-muted"
                  style={{ background: 'color-mix(in srgb, var(--line) 80%, transparent)' }}
                  aria-hidden
                >
                  <DetailChevron size={14} />
                </span>
              ) : null}
            </div>
          </div>

          {hasUsage ? (
            <div className="mt-2.5 flex items-center gap-2.5">
              <div
                className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full"
                style={{ background: 'color-mix(in srgb, var(--line) 70%, transparent)' }}
                role="progressbar"
                aria-valuenow={usageWidth}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t('accounts.usage', {
                  uses: usage.uses,
                  required: usage.required,
                })}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{ width: `${usageWidth}%`, background: barColor }}
                />
              </div>
              <p
                className="flex shrink-0 items-center gap-1 text-xs font-medium leading-none"
                style={{ color: statusColor }}
              >
                {usage.status === 'ok' ? <TrophyIcon size={11} /> : null}
                <span>
                  {t(`accounts.status.${usage.status}`)}
                  {' · '}
                  {t('accounts.usage', { uses: usage.uses, required: usage.required })}
                </span>
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  )
}

/** Segmented control: plastic card faces vs compact list rows. */
export function CardsViewToggle({
  view,
  onChange,
}: {
  view: CardsView
  onChange: (view: CardsView) => void
}) {
  const { t } = useTranslation()
  return (
    <div
      className="flex shrink-0 rounded-full border border-line bg-elevated p-0.5"
      role="group"
      aria-label={t('accounts.cardsView')}
    >
      <ToggleBtn
        active={view === 'plastic'}
        label={t('accounts.viewPlastic')}
        onClick={() => onChange('plastic')}
      >
        <PlasticIcon />
      </ToggleBtn>
      <ToggleBtn
        active={view === 'list'}
        label={t('accounts.viewList')}
        onClick={() => onChange('list')}
      >
        <ListIcon />
      </ToggleBtn>
    </div>
  )
}

function ToggleBtn({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
        active ? 'bg-teal text-[var(--bg)]' : 'text-muted'
      }`}
    >
      {children}
    </button>
  )
}

function ChipMark() {
  return (
    <svg viewBox="0 0 40 30" width="30" height="22" aria-hidden className="shrink-0 sm:h-[26px] sm:w-[34px]">
      <rect
        x="1"
        y="1"
        width="38"
        height="28"
        rx="5"
        fill="#D4AF37"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="1"
      />
      <path d="M1 10h38M1 20h38M14 1v28M26 1v28" stroke="rgba(0,0,0,0.22)" strokeWidth="1" />
    </svg>
  )
}

function PlasticIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M2.5 10h19" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden>
      <path
        d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
