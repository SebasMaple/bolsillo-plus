export const TIMEZONE = 'America/Bogota'

export type AccountType = 'checking' | 'savings' | 'cash' | 'investment' | 'loan'
export type CardKind = 'debit' | 'credit'
export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'other'
export type MovementType = 'income' | 'expense' | 'transfer' | 'pocket_allocate'
export type AllocateDirection = 'in' | 'out'
export type CategoryKind = 'income' | 'expense'
export type Locale = 'es' | 'en'
export type CardUsageStatus = 'ok' | 'risk' | 'missed' | 'progress' | 'none'
export type PropertyKind = 'car' | 'house' | 'terrain' | 'other'

export const PROPERTY_KINDS: PropertyKind[] = ['car', 'house', 'terrain', 'other']

export const ACCOUNT_TYPES: AccountType[] = [
  'checking',
  'savings',
  'cash',
  'investment',
  'loan',
]

export const ASSET_TYPES: AccountType[] = ['checking', 'savings', 'cash', 'investment']

export interface Household {
  id: string
  name: string
  timezone: string
  inviteCode: string
  createdAt: string
  updatedAt: string
}

export interface Membership {
  householdId: string
  userId: string
  /** Full name — avatar initials, settings, activity attribution. */
  displayName: string
  /** Casual name for greetings and chips beside the avatar. */
  friendlyName: string
  locale: Locale
  createdAt: string
  updatedAt: string
}

export interface Account {
  id: string
  householdId: string
  name: string
  type: AccountType
  bank: string | null
  lastFour: string | null
  openingBalance: number
  /** Membership userId; null = shared household asset. */
  ownerUserId: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Card {
  id: string
  householdId: string
  name: string
  bank: string
  kind: CardKind
  brand: CardBrand | null
  lastFour: string | null
  creditLimit: number | null
  minUsesPerPeriod: number | null
  linkedAccountId: string | null
  openingBalance: number
  /** Membership userId; null = shared household asset. */
  ownerUserId: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Pocket {
  id: string
  householdId: string
  name: string
  target: number | null
  color: string
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Category {
  id: string
  householdId: string
  name: string
  kind: CategoryKind
  icon: string
  color: string
  /** Null = top-level; set = subcategory of that parent (one level only). */
  parentCategoryId: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Property {
  id: string
  householdId: string
  name: string
  kind: PropertyKind
  /** Estimated value in integer COP pesos (not centavos). */
  value: number
  /** Membership userId; null = shared household property. */
  ownerUserId: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Company {
  id: string
  householdId: string
  name: string
  /** Optional tax ID / NIT. */
  taxId: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Movement {
  id: string
  householdId: string
  occurredOn: string
  type: MovementType
  amount: number
  description: string
  accountId: string | null
  toAccountId: string | null
  cardId: string | null
  pocketId: string | null
  categoryId: string | null
  /** Friendly company for tax tagging; null = personal. */
  companyId: string | null
  allocateDirection: AllocateDirection | null
  createdBy: string
  voidedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Snapshot {
  household: Household | undefined
  memberships: Membership[]
  accounts: Account[]
  cards: Card[]
  pockets: Pocket[]
  categories: Category[]
  properties: Property[]
  companies: Company[]
  movements: Movement[]
}

/** Snapshot without movements — cheap to refresh when only entities change. */
export type HouseholdEntities = Omit<Snapshot, 'movements'>

export const POCKET_COLORS = ['#0E5C55', '#C4A35A', '#B45309', '#3D5A80', '#7A4E7A', '#2F6F4E']
