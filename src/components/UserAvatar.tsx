import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { casualNameOf, fullNameOf } from '../domain/memberName'
import { useAuth, useEntities } from '../state/AppProvider'

/** Solid hues that keep white initials readable in light and dark themes. */
const AVATAR_COLORS = ['#0E5C55', '#8B6914', '#9A3412', '#3D5A80', '#2F6F4E', '#6B3D5A']

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function colorForUserId(userId: string): string {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

export function UserAvatar({
  name,
  userId,
  size = 36,
  className = '',
}: {
  /** Full name — used only for initials. */
  name: string
  userId: string
  size?: number
  className?: string
}) {
  const initials = initialsFromName(name)
  // ~34% of diameter leaves clear padding inside the circle; avoid a high
  // floor that makes tiny badges look cramped.
  const fontSize = Math.max(8, Math.round(size * 0.34))
  return (
    <span
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold ${className}`}
      style={{
        width: size,
        height: size,
        background: colorForUserId(userId),
        color: '#fff',
        fontSize,
        lineHeight: 1,
        letterSpacing: initials.length > 1 ? '-0.06em' : undefined,
        paddingInline: 1,
      }}
      aria-hidden
    >
      {initials}
    </span>
  )
}

/** Resolves the signed-in member and renders a link to Más / Settings. */
export function CurrentUserChip({
  showName = false,
  size = 36,
  className = '',
}: {
  /**
   * - false: avatar only
   * - true: avatar + name always
   * - 'auto': avatar only until xl (1280px), then avatar + name
   */
  showName?: boolean | 'auto'
  size?: number
  className?: string
}) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { entities } = useEntities()
  if (!user) return null

  const me = entities?.memberships.find((m) => m.userId === user.id)
  const fallback = user.email?.split('@')[0] || t('settings.you')
  const fullName = fullNameOf(me, fallback)
  const casual = casualNameOf(me, fallback)

  const nameClass =
    showName === 'auto'
      ? 'hidden min-w-0 max-w-[8.5rem] truncate text-sm font-semibold text-ink 2xl:inline'
      : showName
        ? 'min-w-0 max-w-[8.5rem] truncate text-sm font-semibold text-ink'
        : null

  return (
    <Link
      to="/more"
      className={`inline-flex items-center gap-2 rounded-full transition hover:opacity-90 active:scale-[0.97] ${className}`}
      aria-label={t('settings.signedInAs', { name: fullName })}
      title={fullName}
    >
      <UserAvatar name={fullName} userId={user.id} size={size} />
      {nameClass ? <span className={nameClass}>{casual}</span> : null}
    </Link>
  )
}
