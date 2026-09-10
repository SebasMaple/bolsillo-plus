import type {
  Account,
  Card,
  Category,
  Company,
  Household,
  Membership,
  Movement,
  Pocket,
  Property,
} from '../domain/types'

/** Coerce cloud numeric fields to integer COP pesos; bad values become 0. */
function integerPesos(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.round(n)
}

export function toSnakeHousehold(row: Household) {
  return {
    id: row.id,
    name: row.name,
    timezone: row.timezone,
    invite_code: row.inviteCode,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakeHousehold(row: Record<string, string>): Household {
  return {
    id: row.id,
    name: row.name,
    timezone: row.timezone,
    inviteCode: row.invite_code,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toSnakeMembership(row: Membership) {
  const displayName = row.displayName ?? ''
  const friendly =
    row.friendlyName?.trim() ||
    displayName.trim().split(/\s+/).filter(Boolean)[0] ||
    displayName
  return {
    household_id: row.householdId,
    user_id: row.userId,
    display_name: displayName,
    friendly_name: friendly,
    locale: row.locale,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakeMembership(row: Record<string, string>): Membership {
  const displayName = row.display_name ?? ''
  const friendly =
    row.friendly_name?.trim() ||
    displayName.trim().split(/\s+/).filter(Boolean)[0] ||
    displayName
  return {
    householdId: row.household_id,
    userId: row.user_id,
    displayName,
    friendlyName: friendly,
    locale: (row.locale as Membership['locale']) || 'es',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toSnakeAccount(row: Account) {
  return {
    id: row.id,
    household_id: row.householdId,
    name: row.name,
    type: row.type,
    bank: row.bank,
    last_four: row.lastFour,
    opening_balance: row.openingBalance,
    owner_user_id: row.ownerUserId,
    archived_at: row.archivedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakeAccount(row: Record<string, unknown>): Account {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    type: row.type as Account['type'],
    bank: row.bank == null ? null : String(row.bank),
    lastFour: row.last_four == null || row.last_four === '' ? null : String(row.last_four),
    openingBalance: integerPesos(row.opening_balance),
    ownerUserId: row.owner_user_id == null ? null : String(row.owner_user_id),
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

export function toSnakeCard(row: Card) {
  return {
    id: row.id,
    household_id: row.householdId,
    name: row.name,
    bank: row.bank,
    kind: row.kind,
    brand: row.brand,
    last_four: row.lastFour,
    credit_limit: row.creditLimit,
    min_uses_per_period: row.minUsesPerPeriod,
    linked_account_id: row.linkedAccountId,
    opening_balance: row.openingBalance,
    owner_user_id: row.ownerUserId,
    archived_at: row.archivedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakeCard(row: Record<string, unknown>): Card {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    bank: String(row.bank ?? ''),
    kind: row.kind as Card['kind'],
    brand: (row.brand as Card['brand']) ?? null,
    lastFour: row.last_four == null || row.last_four === '' ? null : String(row.last_four),
    creditLimit: row.credit_limit == null ? null : integerPesos(row.credit_limit),
    minUsesPerPeriod: row.min_uses_per_period == null ? null : integerPesos(row.min_uses_per_period, 0),
    linkedAccountId: (row.linked_account_id as string | null) ?? null,
    openingBalance: integerPesos(row.opening_balance ?? 0),
    ownerUserId: row.owner_user_id == null ? null : String(row.owner_user_id),
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

export function toSnakePocket(row: Pocket) {
  return {
    id: row.id,
    household_id: row.householdId,
    name: row.name,
    target: row.target,
    color: row.color,
    archived_at: row.archivedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakePocket(row: Record<string, unknown>): Pocket {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    target: row.target == null ? null : integerPesos(row.target),
    color: String(row.color),
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

export function toSnakeCategory(row: Category) {
  return {
    id: row.id,
    household_id: row.householdId,
    name: row.name,
    kind: row.kind,
    icon: row.icon,
    color: row.color,
    parent_category_id: row.parentCategoryId,
    archived_at: row.archivedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakeCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    kind: row.kind as Category['kind'],
    icon: String(row.icon ?? ''),
    color: String(row.color ?? ''),
    parentCategoryId: (row.parent_category_id as string | null) ?? null,
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

export function toSnakeMovement(row: Movement) {
  return {
    id: row.id,
    household_id: row.householdId,
    occurred_on: row.occurredOn,
    type: row.type,
    amount: row.amount,
    description: row.description,
    account_id: row.accountId,
    to_account_id: row.toAccountId,
    card_id: row.cardId,
    pocket_id: row.pocketId,
    category_id: row.categoryId,
    company_id: row.companyId,
    allocate_direction: row.allocateDirection,
    created_by: row.createdBy,
    voided_at: row.voidedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakeMovement(row: Record<string, unknown>): Movement {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    occurredOn: String(row.occurred_on),
    type: row.type as Movement['type'],
    amount: integerPesos(row.amount),
    description: String(row.description ?? ''),
    accountId: (row.account_id as string | null) ?? null,
    toAccountId: (row.to_account_id as string | null) ?? null,
    cardId: (row.card_id as string | null) ?? null,
    pocketId: (row.pocket_id as string | null) ?? null,
    categoryId: (row.category_id as string | null) ?? null,
    companyId: (row.company_id as string | null) ?? null,
    allocateDirection: (row.allocate_direction as Movement['allocateDirection']) ?? null,
    createdBy: String(row.created_by),
    voidedAt: (row.voided_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

export function toSnakeProperty(row: Property) {
  return {
    id: row.id,
    household_id: row.householdId,
    name: row.name,
    kind: row.kind,
    value: row.value,
    owner_user_id: row.ownerUserId,
    archived_at: row.archivedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakeProperty(row: Record<string, unknown>): Property {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    kind: row.kind as Property['kind'],
    value: integerPesos(row.value),
    ownerUserId: row.owner_user_id == null ? null : String(row.owner_user_id),
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

export function toSnakeCompany(row: Company) {
  return {
    id: row.id,
    household_id: row.householdId,
    name: row.name,
    tax_id: row.taxId,
    archived_at: row.archivedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function fromSnakeCompany(row: Record<string, unknown>): Company {
  return {
    id: String(row.id),
    householdId: String(row.household_id),
    name: String(row.name),
    taxId: row.tax_id == null || row.tax_id === '' ? null : String(row.tax_id),
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}
