import type { MovementType } from '../domain/types'

/** Accent + copy metadata for each movement type in the sheet. */
export const TYPE_CONFIG: Record<
  MovementType,
  {
    label: string
    emoji: string
    cssVar: string
    textClass: string
    borderClass: string
    saveVariant: 'danger' | 'ok' | 'primary' | 'gold'
  }
> = {
  expense: {
    label: 'movement.expense',
    emoji: '↑',
    cssVar: '--danger',
    textClass: 'text-danger',
    borderClass: 'border-danger',
    saveVariant: 'danger',
  },
  income: {
    label: 'movement.income',
    emoji: '↓',
    cssVar: '--ok',
    textClass: 'text-ok',
    borderClass: 'border-ok',
    saveVariant: 'ok',
  },
  transfer: {
    label: 'movement.transfer',
    emoji: '⇄',
    cssVar: '--teal',
    textClass: 'text-teal',
    borderClass: 'border-teal',
    saveVariant: 'primary',
  },
  pocket_allocate: {
    label: 'movement.pocket',
    emoji: '⊡',
    cssVar: '--gold',
    textClass: 'text-[var(--gold)]',
    borderClass: 'border-[var(--gold)]',
    saveVariant: 'gold',
  },
}
