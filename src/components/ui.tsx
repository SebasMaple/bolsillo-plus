import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { digitsFromInput, formatCop } from '../domain/money'

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'danger' | 'gold' | 'ok'
}) {
  const styles: Record<string, string> = {
    primary: 'bg-teal text-[var(--bg)] shadow-card disabled:opacity-50',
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
    <label className="block">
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
      className={`min-h-touch w-full rounded-2xl border border-line bg-elevated px-4 text-ink outline-none ${className}`}
      {...props}
    />
  )
}

export function Chip({
  active,
  children,
  onClick,
  className = '',
  activeClassName = 'border-transparent bg-teal text-[var(--bg)]',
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
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`rounded-3xl bg-elevated p-4 shadow-card ${className}`}>{children}</div>
  )
}

export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <Card className="text-center">
      <p className="font-semibold">{title}</p>
      {body ? <p className="mt-2 text-sm text-muted">{body}</p> : null}
    </Card>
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
    <div className="fixed inset-0 z-50 flex touch-none overscroll-none max-lg:flex-col max-lg:justify-end lg:items-center lg:justify-center lg:p-8">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close"
        onClick={onClose}
      />
      <div
        className="relative z-10 mx-auto flex w-full min-h-0 touch-auto flex-col overflow-hidden bg-cream shadow-sheet max-lg:max-h-[92dvh] max-lg:max-w-[720px] max-lg:rounded-t-3xl lg:max-h-[90vh] lg:max-w-3xl lg:rounded-3xl"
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

export function Amount({ value, className = '' }: { value: number; className?: string }) {
  return <span className={`font-serif tabular ${className}`}>{formatCop(value)}</span>
}

export function MoneyInput({
  value,
  onChange,
  placeholder,
  autoFocus,
  className = '',
}: {
  value: string
  onChange: (digits: string) => void
  placeholder?: string
  autoFocus?: boolean
  className?: string
}) {
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      placeholder={placeholder}
      className={`min-h-touch w-full rounded-2xl border border-line bg-elevated px-4 font-serif tabular text-ink outline-none focus:border-teal ${className}`}
      value={value ? formatCop(Number(value)) : ''}
      onChange={(e) => onChange(digitsFromInput(e.target.value))}
    />
  )
}
