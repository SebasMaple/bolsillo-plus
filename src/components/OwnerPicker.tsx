import { useTranslation } from 'react-i18next'
import { Chip } from './ui'
import { UserAvatar } from './UserAvatar'
import { casualNameOf, fullNameOf } from '../domain/memberName'
import type { Membership } from '../domain/types'

/** Shared vs member owner chips for accounts and cards. */
export function OwnerPicker({
  value,
  memberships,
  onChange,
}: {
  value: string | null
  memberships: Membership[]
  onChange: (ownerUserId: string | null) => void
}) {
  const { t } = useTranslation()

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-muted">{t('accounts.owner')}</p>
      <div className="flex flex-wrap gap-2">
        <Chip active={value == null} onClick={() => onChange(null)}>
          {t('accounts.ownerShared')}
        </Chip>
        {memberships.map((m) => (
          <Chip
            key={m.userId}
            active={value === m.userId}
            onClick={() => onChange(m.userId)}
          >
            <span className="inline-flex items-center gap-1.5">
              <UserAvatar
                name={fullNameOf(m, m.displayName)}
                userId={m.userId}
                size={20}
              />
              {casualNameOf(m, m.displayName)}
            </span>
          </Chip>
        ))}
      </div>
    </div>
  )
}
