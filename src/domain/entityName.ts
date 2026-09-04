import type { AccountType, CardBrand } from './types'

/** Fallback label when no familiar name is set — bank + last four, or type for cash. */
export function defaultAccountName(input: {
  type: AccountType
  bank: string | null
  lastFour: string | null
  typeLabel: string
}): string {
  if (input.type === 'cash' || !input.bank?.trim()) return input.typeLabel
  const bank = input.bank.trim()
  const digits = input.lastFour?.trim()
  return digits && digits.length === 4 ? `${bank} · ${digits}` : bank
}

/** Fallback label when no familiar name is set — brand + last four. */
export function defaultCardName(input: {
  brand: CardBrand | null
  lastFour: string | null
  brandLabel: string
  bank: string
}): string {
  const digits = input.lastFour?.trim()
  const brand = input.brandLabel.trim() || input.bank.trim()
  return digits && digits.length === 4 ? `${brand} · ${digits}` : brand
}

/** Prefer a trimmed familiar name; otherwise the auto label. */
export function resolveEntityName(familiar: string, fallback: string): string {
  const custom = familiar.trim()
  return custom || fallback
}
