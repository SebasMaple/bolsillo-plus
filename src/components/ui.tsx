import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { digitsFromInput, formatCop } from '../domain/money'
import { HIDDEN_AMOUNT } from '../lib/hideValues'

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'danger' | 'gold' | 'ok'
}) {
  const styles: Record<string, string> = {
    primary: 'bg-[var(--solid)] text-[var(--solid-fg)] shadow-card disabled:opacity-50',
    ghost: 'bg-elevated text-ink border border-line',
    danger: 'bg-danger text-white disabled:opacity-50',
    gold: 'bg-gold text-[#1c2421] disabled:opacity-50',
    ok: 'bg-ok text-white shadow-card disabled:opacity-50',
  }
  return (
    <button
      type="button"
      className={`min-h-touch rounded-2xl px-4 py-3 font-semibold ${styles[variant]} ${className}`}
      {...props}
    />
  )
}

export function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="block min-w-0 max-w-full">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}

export function TextInput({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`box-border min-h-touch w-full min-w-0 max-w-full rounded-2xl border border-line bg-elevated px-4 text-ink outline-none focus:border-teal disabled:opacity-60 ${className}`}
      {...props}
    />
  )
}

export function Chip({
  active,
  children,
  onClick,
  className = '',
  activeClassName = 'border-transparent bg-[var(--solid)] text-[var(--solid-fg)]',
  idleClassName = 'border border-line bg-elevated text-ink',
}: {
  active?: boolean
  children: ReactNode
  onClick?: () => void
  className?: string
  activeClassName?: string
  idleClassName?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-touch shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
        active ? activeClassName : idleClassName
      } ${className}`}
    >
      {children}
    </button>
  )
}

export function Card({
  children,
  className = '',
  tone = 'default',
}: {
  children: ReactNode
  className?: string
  /** `solid` uses brand fill — avoids fighting default `bg-elevated` in the cascade. */
  tone?: 'default' | 'solid'
}) {
  const tones = {
    default: 'bg-elevated shadow-card',
    solid: 'bg-[var(--solid)] text-[var(--solid-fg)] shadow-none',
  }
  return <div className={`rounded-3xl p-4 ${tones[tone]} ${className}`}>{children}</div>
}

export function Empty({
  title,
  body,
  illustration = 'default',
}: {
  title: string
  body?: string
  illustration?: 'default' | 'month' | 'pockets'
}) {
  return (
    <div className="flex min-h-[42vh] flex-col items-center justify-center px-6 py-10 text-center">
      <div
        className="mb-5 flex h-28 w-28 items-center justify-center rounded-full"
        style={{ background: 'color-mix(in srgb, var(--teal) 12%, var(--bg-elevated))' }}
        aria-hidden
      >
        {illustration === 'month' ? (
          <EmptyMonthArt />
        ) : illustration === 'pockets' ? (
          <EmptyPocketsArt />
        ) : (
          <EmptyDefaultArt />
        )}
      </div>
      <p className="max-w-xs font-serif text-2xl leading-snug">{title}</p>
      {body ? <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{body}</p> : null}
    </div>
  )
}

/** Dashed teal empty state with CTA — used on accounts / property / companies lists. */
export function SectionEmpty({
  body,
  actionLabel,
  onAction,
  className = '',
}: {
  body: string
  actionLabel: string
  onAction: () => void
  className?: string
}) {
  return (
    <div
      className={`rounded-3xl px-4 py-8 text-center ${className}`}
      style={{
        background: 'color-mix(in srgb, var(--teal) 8%, var(--bg-elevated))',
        border: '1px dashed color-mix(in srgb, var(--teal) 28%, var(--line))',
      }}
    >
      <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted">{body}</p>
      <Button className="mt-4" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  )
}

function EmptyMonthArt() {
  return (
    <svg viewBox="0 0 80 80" width="72" height="72" fill="none" aria-hidden>
      <rect x="14" y="18" width="52" height="48" rx="10" fill="var(--bg-elevated)" stroke="var(--teal)" strokeWidth="2.5" />
      <path d="M14 34h52" stroke="var(--teal)" strokeWidth="2.5" />
      <path d="M28 14v10M52 14v10" stroke="var(--teal)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="30" cy="46" r="3" fill="var(--gold)" />
      <circle cx="40" cy="46" r="3" fill="color-mix(in srgb, var(--teal) 35%, var(--bg-elevated))" />
      <circle cx="50" cy="46" r="3" fill="color-mix(in srgb, var(--teal) 35%, var(--bg-elevated))" />
      <circle cx="30" cy="56" r="3" fill="color-mix(in srgb, var(--teal) 35%, var(--bg-elevated))" />
      <circle cx="40" cy="56" r="3" fill="color-mix(in srgb, var(--teal) 35%, var(--bg-elevated))" />
    </svg>
  )
}

function EmptyPocketsArt() {
  return (
    <svg viewBox="0 0 80 80" width="72" height="72" fill="none" aria-hidden>
      <path
        d="M18 32h44a6 6 0 0 1 6 6v22a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10V38a6 6 0 0 1 6-6z"
        fill="var(--bg-elevated)"
        stroke="var(--teal)"
        strokeWidth="2.5"
      />
      <path
        d="M30 32v-4a10 10 0 0 1 20 0v4"
        stroke="var(--teal)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="40" cy="48" r="7" fill="color-mix(in srgb, var(--gold) 55%, var(--bg-elevated))" stroke="var(--gold)" strokeWidth="2" />
      <path d="M40 44.5v7M36.5 48h7" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function EmptyDefaultArt() {
  return (
    <svg viewBox="0 0 80 80" width="72" height="72" fill="none" aria-hidden>
      <rect x="16" y="22" width="48" height="38" rx="10" fill="var(--bg-elevated)" stroke="var(--teal)" strokeWidth="2.5" />
      <path d="M28 38h24M28 48h16" stroke="var(--teal)" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      <circle cx="56" cy="24" r="10" fill="color-mix(in srgb, var(--gold) 45%, var(--bg-elevated))" stroke="var(--gold)" strokeWidth="2" />
      <path d="M56 20v8M52 24h8" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const scrollY = window.scrollY
    const { overflow, position, top, width } = document.body.style
    document.body.style.overflow = 'hidden'
    document.body.style.position = 'fixed'
    document.body.style.top = `-${scrollY}px`
    document.body.style.width = '100%'
    return () => {
      document.body.style.overflow = overflow
      document.body.style.position = position
      document.body.style.top = top
      document.body.style.width = width
      window.scrollTo(0, scrollY)
    }
  }, [open])

  if (!open) return null
  return (
    <div className="sheet-root fixed inset-0 z-50 flex touch-none overscroll-none max-lg:flex-col max-lg:justify-end lg:items-center lg:justify-center lg:p-8 lg:pl-[calc(15rem+2rem)]">
      <button
        type="button"
        className="sheet-backdrop absolute inset-0 bg-black/60"
        aria-label="Close"
        onClick={onClose}
      />
      <div
        className="sheet-panel relative z-10 mx-auto flex w-full min-h-0 touch-auto flex-col overflow-hidden bg-cream shadow-sheet max-lg:max-h-[92dvh] max-lg:max-w-[720px] max-lg:rounded-t-3xl lg:max-h-[90vh] lg:max-w-3xl lg:rounded-3xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-3 pt-5 lg:px-6 lg:pt-6">
          <h2 id="sheet-title" className="text-lg font-semibold lg:text-xl">
            {title}
          </h2>
          <button type="button" className="min-h-touch px-2 text-muted" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="sheet-scroll no-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-4 pb-[calc(16px+var(--safe-bottom))] lg:px-6 lg:pb-6">
          {children}
        </div>
      </div>
    </div>
  )
}

export function Amount({
  value,
  className = '',
  hidden = false,
}: {
  value: number
  className?: string
  /** When true, shows a fixed mask instead of the formatted amount. */
  hidden?: boolean
}) {
  return (
    <span className={`font-serif tabular ${className}`}>
      {hidden ? HIDDEN_AMOUNT : formatCop(value)}
    </span>
  )
}

/** Soft pulse placeholder for loading states. */
export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-2xl ${className}`}
      style={{ background: 'color-mix(in srgb, var(--line) 55%, var(--bg-elevated))' }}
      aria-hidden
    />
  )
}

export function MoneyInput({
  value,
  onChange,
  placeholder,
  autoFocus,
  disabled,
  className = '',
  inputRef,
}: {
  value: string
  onChange: (digits: string) => void
  placeholder?: string
  autoFocus?: boolean
  disabled?: boolean
  className?: string
  inputRef?: Ref<HTMLInputElement>
}) {
  return (
    <input
      ref={inputRef}
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      disabled={disabled}
      placeholder={placeholder}
      className={`min-h-touch w-full rounded-2xl border border-line bg-elevated px-4 font-serif tabular text-ink outline-none focus:border-teal disabled:opacity-60 ${className}`}
      value={value ? formatCop(Number(value)) : ''}
      onChange={(e) => onChange(digitsFromInput(e.target.value))}
    />
  )
}
