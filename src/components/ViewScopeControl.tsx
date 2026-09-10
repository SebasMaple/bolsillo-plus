import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { casualNameOf, fullNameOf } from '../domain/memberName'
import { useResolvedViewScope } from '../lib/viewScope'
import { useAuth, useEntities } from '../state/AppProvider'
import { UserAvatar } from './UserAvatar'

/**
 * Compact “viewing as” control: fixed-size icon with an anchored menu.
 * When a person filter is active, the trigger uses solid emphasis.
 * Pass `embedded` when the control sits inside a shared header cluster.
 */
export function ViewScopeControl({
  className = '',
  embedded = false,
}: {
  className?: string
  /** Drop outer border so it sits flush in a grouped control pill. */
  embedded?: boolean
}) {
  const { t } = useTranslation()
  const { entities } = useEntities()
  const { user } = useAuth()
  const { selected, setViewScope } = useResolvedViewScope()
  const [open, setOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const memberships = entities?.memberships ?? []
  const filtered = selected !== 'household'

  useEffect(() => {
    if (!open) return

    function place() {
      const el = triggerRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      setMenuPos({
        top: rect.bottom + 8,
        right: Math.max(8, window.innerWidth - rect.right),
      })
    }

    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }

    function onPointer(e: MouseEvent | TouchEvent) {
      const target = e.target as Node
      if (triggerRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setOpen(false)
    }

    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('touchstart', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('touchstart', onPointer)
    }
  }, [open])

  if (!entities?.household || memberships.length === 0) return null

  const activeMember =
    selected === 'household'
      ? null
      : memberships.find((m) => m.userId === selected) ?? null
  const triggerLabel =
    selected === 'household'
      ? t('viewScope.household')
      : casualNameOf(activeMember, activeMember?.displayName ?? t('viewScope.person'))

  function choose(next: string) {
    setViewScope(next)
    setOpen(false)
  }

  return (
    <div className={`relative shrink-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={t('viewScope.viewingAs', { name: triggerLabel })}
        title={t('viewScope.viewingAs', { name: triggerLabel })}
        className={`relative flex items-center justify-center rounded-full border transition active:scale-95 ${
          embedded ? 'h-9 w-9' : 'h-10 w-10'
        } ${
          filtered
            ? 'border-transparent bg-[var(--solid)] text-[var(--solid-fg)] shadow-card'
            : embedded
              ? 'border-transparent bg-transparent text-ink hover:bg-[var(--bg)]'
              : 'border-line bg-elevated text-ink'
        }`}
      >
        {selected === 'household' || !activeMember ? (
          <HomeMark size={18} />
        ) : (
          <UserAvatar
            name={fullNameOf(activeMember, activeMember.displayName)}
            userId={activeMember.userId}
            size={embedded ? 26 : 28}
          />
        )}
        <span
          className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border ${
            filtered
              ? 'border-transparent bg-[var(--solid-fg)] text-[var(--solid)]'
              : 'border-line bg-elevated text-muted'
          }`}
          aria-hidden
        >
          <ChevronMark />
        </span>
      </button>

      {open && menuPos ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/45"
            aria-label={t('common.cancel')}
            onClick={() => setOpen(false)}
          />
          <div
            ref={menuRef}
            id={menuId}
            role="listbox"
            aria-label={t('viewScope.label')}
            className="fixed z-50 w-[min(18.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-line bg-elevated shadow-sheet"
            style={{ top: menuPos.top, right: menuPos.right }}
          >
            <div className="border-b border-line px-3 py-2.5">
              <p className="text-sm font-semibold text-ink">{t('viewScope.label')}</p>
              <p className="mt-0.5 text-xs text-muted">{t('viewScope.hint')}</p>
            </div>
            <div className="max-h-[min(22rem,70vh)] overflow-y-auto p-1.5 no-scrollbar">
              <ScopeRow
                active={selected === 'household'}
                label={t('viewScope.household')}
                hint={t('viewScope.householdHint')}
                onClick={() => choose('household')}
                leading={
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full"
                    style={{
                      background: 'color-mix(in srgb, var(--teal) 16%, var(--bg-elevated))',
                      color: 'var(--teal)',
                    }}
                  >
                    <HomeMark size={18} />
                  </span>
                }
              />
              {memberships.map((m) => {
                const full = fullNameOf(m, m.displayName)
                const casual = casualNameOf(m, full)
                const isYou = m.userId === user?.id
                return (
                  <ScopeRow
                    key={m.userId}
                    active={selected === m.userId}
                    label={casual}
                    hint={isYou ? t('viewScope.you') : full !== casual ? full : undefined}
                    onClick={() => choose(m.userId)}
                    leading={<UserAvatar name={full} userId={m.userId} size={36} />}
                  />
                )
              })}
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

function ScopeRow({
  active,
  label,
  hint,
  leading,
  onClick,
}: {
  active: boolean
  label: string
  hint?: string
  leading: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={onClick}
      className={`flex min-h-touch w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
        active
          ? 'bg-[var(--solid)] text-[var(--solid-fg)]'
          : 'text-ink hover:bg-[var(--bg)]'
      }`}
    >
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{label}</span>
        {hint ? (
          <span className={`block truncate text-xs ${active ? 'opacity-80' : 'text-muted'}`}>
            {hint}
          </span>
        ) : null}
      </span>
      {active ? <CheckMark /> : null}
    </button>
  )
}

function HomeMark({ size = 16 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0"
    >
      <path d="M4 10.5 12 4l8 6.5V20H4v-9.5z" />
      <path d="M9 20v-6h6v6" />
    </svg>
  )
}

function ChevronMark() {
  return (
    <svg viewBox="0 0 12 12" width="8" height="8" fill="none" aria-hidden>
      <path
        d="M3 4.5 6 7.5 9 4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden className="shrink-0">
      <path
        d="M5 12.5 10 17.5 19 7"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
