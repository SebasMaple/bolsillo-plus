import { useTranslation } from 'react-i18next'
import { casualNameOf, fullNameOf } from '../domain/memberName'
import type { Membership } from '../domain/types'
import { UserAvatar, colorForUserId } from './UserAvatar'

type OwnerBadgeVariant = 'default' | 'onDark'

/** Solid household teal — same visual weight as member avatar fills. */
const SHARED_COLOR = '#0E5C55'

/**
 * Compact owner indicator for accounts, cards, and movements.
 * Hidden when the household has fewer than two members (nothing to distinguish).
 *
 * With a name: soft color-tinted pill (avatar + casual name).
 * Avatar-only: bare mark — no nested pill — for dense rows and card faces.
 */
export function OwnerBadge({
  ownerUserId,
  memberships,
  showName = true,
  size = 22,
  variant = 'default',
  className = '',
}: {
  /** Membership userId; null = shared household asset. */
  ownerUserId: string | null
  memberships: Membership[]
  showName?: boolean
  size?: number
  variant?: OwnerBadgeVariant
  className?: string
}) {
  const { t } = useTranslation()
  if (memberships.length < 2) return null

  const member =
    ownerUserId != null ? memberships.find((m) => m.userId === ownerUserId) : undefined
  const isShared = ownerUserId == null || !member

  const label = isShared
    ? t('accounts.ownerShared')
    : casualNameOf(member, member?.displayName ?? '')
  const title = isShared
    ? t('accounts.ownerShared')
    : fullNameOf(member, member?.displayName ?? label)

  const accent = isShared ? SHARED_COLOR : colorForUserId(member.userId)
  const mark = isShared ? (
    <SharedMark size={size} variant={variant} />
  ) : (
    <UserAvatar
      name={fullNameOf(member, member.displayName)}
      userId={member.userId}
      size={size}
    />
  )

  if (!showName) {
    return (
      <span
        className={`inline-flex shrink-0 ${className}`}
        title={title}
        aria-label={t('accounts.ownerOf', { name: label })}
      >
        {variant === 'onDark' ? (
          <span
            className="inline-flex rounded-full"
            style={{ boxShadow: '0 0 0 1.5px rgba(255,255,255,0.55)' }}
          >
            {mark}
          </span>
        ) : (
          mark
        )}
      </span>
    )
  }

  const pillStyle =
    variant === 'onDark'
      ? {
          background: 'rgba(255,255,255,0.2)',
          color: '#fff',
        }
      : {
          background: `color-mix(in srgb, ${accent} 14%, var(--bg-elevated))`,
          color: 'var(--ink)',
        }

  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 ${className}`}
      style={pillStyle}
      title={title}
      aria-label={t('accounts.ownerOf', { name: label })}
    >
      {mark}
      <span className="min-w-0 truncate text-[11px] font-semibold leading-none tracking-tight">
        {label}
      </span>
    </span>
  )
}

/** Compact creator mark for movement rows — avatar + casual name when household is shared. */
export function OwnerDot({
  userId,
  memberships,
  size = 18,
  showName = true,
  className = '',
}: {
  userId: string
  memberships: Membership[]
  size?: number
  showName?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  if (memberships.length < 2) return null

  const member = memberships.find((m) => m.userId === userId)
  if (!member) return null

  const full = fullNameOf(member, member.displayName)
  const casual = casualNameOf(member, member.displayName)
  const accent = colorForUserId(member.userId)

  if (!showName) {
    return (
      <span
        className={`inline-flex shrink-0 ${className}`}
        title={full}
        aria-label={t('accounts.ownerOf', { name: casual })}
      >
        <UserAvatar name={full} userId={member.userId} size={size} />
      </span>
    )
  }

  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 ${className}`}
      style={{
        background: `color-mix(in srgb, ${accent} 14%, var(--bg-elevated))`,
        color: 'var(--ink)',
      }}
      title={full}
      aria-label={t('accounts.ownerOf', { name: casual })}
    >
      <UserAvatar name={full} userId={member.userId} size={size} />
      <span className="min-w-0 truncate text-[11px] font-semibold leading-none tracking-tight">
        {casual}
      </span>
    </span>
  )
}

function SharedMark({ size, variant }: { size: number; variant: OwnerBadgeVariant }) {
  const onDark = variant === 'onDark'
  const bg = onDark ? '#fff' : SHARED_COLOR
  const fg = onDark ? SHARED_COLOR : '#fff'
  const icon = Math.max(10, Math.round(size * 0.55))

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size, background: bg, color: fg }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" width={icon} height={icon} fill="currentColor">
        <path d="M9 12a3.25 3.25 0 1 0 0-6.5A3.25 3.25 0 0 0 9 12Zm8.25.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5Z" />
        <path d="M9 13.25c-3.2 0-5.75 1.55-5.75 4.05 0 .55.45 1 1 1h9.5c.55 0 1-.45 1-1 0-2.5-2.55-4.05-5.75-4.05Zm7.35.6c-.28 0-.52.2-.58.47-.2.9-.1 1.55.2 2.13.2.38.55.55.97.55h3.31c.55 0 1-.45 1-1 0-1.35-1.55-2.15-4.9-2.15Z" />
      </svg>
    </span>
  )
}
