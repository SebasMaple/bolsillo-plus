import type { Account, Card, Category, Movement, Pocket } from './types'
import { POCKET_COLORS } from './types'
import { newId, nowIso } from './ids'
import { addMonths, monthBounds, monthKey, zonedYmd } from './periods'

export interface DemoSeed {
  accounts: Account[]
  cards: Card[]
  pockets: Pocket[]
  movements: Movement[]
}

/** Builds a realistic household snapshot for local debugging (integer COP pesos). */
export function buildDemoSeed(input: {
  householdId: string
  userId: string
  categories: Category[]
}): DemoSeed {
  const now = nowIso()
  const today = zonedYmd()
  const thisMonth = monthKey(today)
  const prevMonth = addMonths(thisMonth, -1)
  const { lastDay: prevLast } = monthBounds(prevMonth)
  const day = Number(today.slice(8, 10))
  const clampDay = (d: number, max: number) => String(Math.min(Math.max(1, d), max)).padStart(2, '0')
  const inThis = (d: number) => `${thisMonth}-${clampDay(d, day)}`
  const inPrev = (d: number) => `${prevMonth}-${clampDay(d, prevLast)}`

  const byName = (nameEs: string, nameEn: string) =>
    input.categories.find((c) => c.name === nameEs || c.name === nameEn)?.id ?? null

  const cat = {
    food: byName('Alimentación', 'Food') ?? byName('Alimentación', 'Groceries'),
    groceries: byName('Mercado', 'Groceries'),
    restaurant: byName('Restaurante', 'Restaurants'),
    transport: byName('Transporte', 'Transport'),
    utilities: byName('Servicios', 'Utilities'),
    leisure: byName('Ocio', 'Leisure'),
    housing: byName('Vivienda', 'Housing'),
    salary: byName('Salario', 'Salary'),
    otherIncome: byName('Otros ingresos', 'Other income'),
    other: byName('Otros', 'Other'),
  }

  const checking: Account = {
    id: newId(),
    householdId: input.householdId,
    name: 'Cuenta nómina',
    type: 'checking',
    bank: 'Bancolombia',
    lastFour: '4821',
    openingBalance: 2_450_000,
    ownerUserId: input.userId,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const savings: Account = {
    id: newId(),
    householdId: input.householdId,
    name: 'Ahorros',
    type: 'savings',
    bank: 'Nequi',
    lastFour: '0193',
    openingBalance: 8_200_000,
    ownerUserId: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const cash: Account = {
    id: newId(),
    householdId: input.householdId,
    name: 'Efectivo',
    type: 'cash',
    bank: null,
    lastFour: null,
    openingBalance: 180_000,
    ownerUserId: input.userId,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }

  const debit: Card = {
    id: newId(),
    householdId: input.householdId,
    name: 'Débito nómina',
    bank: 'Bancolombia',
    kind: 'debit',
    brand: 'visa',
    lastFour: '4821',
    creditLimit: null,
    minUsesPerPeriod: null,
    linkedAccountId: checking.id,
    openingBalance: 0,
    ownerUserId: input.userId,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const credit: Card = {
    id: newId(),
    householdId: input.householdId,
    name: 'Visa Oro',
    bank: 'Bancolombia',
    kind: 'credit',
    brand: 'visa',
    lastFour: '7740',
    creditLimit: 12_000_000,
    minUsesPerPeriod: 3,
    linkedAccountId: null,
    openingBalance: -850_000,
    ownerUserId: input.userId,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }

  const vacation: Pocket = {
    id: newId(),
    householdId: input.householdId,
    name: 'Vacaciones',
    target: 5_000_000,
    color: POCKET_COLORS[0],
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const emergency: Pocket = {
    id: newId(),
    householdId: input.householdId,
    name: 'Emergencias',
    target: 10_000_000,
    color: POCKET_COLORS[3],
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const gifts: Pocket = {
    id: newId(),
    householdId: input.householdId,
    name: 'Regalos',
    target: 800_000,
    color: POCKET_COLORS[1],
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }

  const mk = (
    partial: Pick<Movement, 'type' | 'amount' | 'occurredOn'> &
      Partial<
        Pick<
          Movement,
          | 'accountId'
          | 'toAccountId'
          | 'cardId'
          | 'pocketId'
          | 'categoryId'
          | 'allocateDirection'
          | 'description'
        >
      >,
  ): Movement => ({
    id: newId(),
    householdId: input.householdId,
    createdBy: input.userId,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
    accountId: null,
    toAccountId: null,
    cardId: null,
    pocketId: null,
    categoryId: null,
    allocateDirection: null,
    description: '',
    ...partial,
  })

  const movements: Movement[] = [
    mk({
      type: 'income',
      amount: 4_800_000,
      occurredOn: inPrev(1),
      accountId: checking.id,
      categoryId: cat.salary,
      description: 'Nómina',
    }),
    mk({
      type: 'expense',
      amount: 1_200_000,
      occurredOn: inPrev(5),
      accountId: checking.id,
      categoryId: cat.housing,
      description: 'Arriendo',
    }),
    mk({
      type: 'expense',
      amount: 186_500,
      occurredOn: inPrev(8),
      accountId: checking.id,
      cardId: debit.id,
      categoryId: cat.groceries ?? cat.food,
    }),
    mk({
      type: 'expense',
      amount: 95_000,
      occurredOn: inPrev(12),
      cardId: credit.id,
      categoryId: cat.leisure,
      description: 'Cine',
    }),
    mk({
      type: 'pocket_allocate',
      amount: 400_000,
      occurredOn: inPrev(15),
      pocketId: vacation.id,
      allocateDirection: 'in',
      description: 'Apartado vacaciones',
    }),
    mk({
      type: 'income',
      amount: 4_800_000,
      occurredOn: inThis(1),
      accountId: checking.id,
      categoryId: cat.salary,
      description: 'Nómina',
    }),
    mk({
      type: 'expense',
      amount: 1_200_000,
      occurredOn: inThis(2),
      accountId: checking.id,
      categoryId: cat.housing,
      description: 'Arriendo',
    }),
    mk({
      type: 'expense',
      amount: 245_800,
      occurredOn: inThis(Math.min(3, day)),
      accountId: checking.id,
      cardId: debit.id,
      categoryId: cat.groceries ?? cat.food,
      description: 'Mercado Jumbo',
    }),
    mk({
      type: 'expense',
      amount: 48_000,
      occurredOn: inThis(Math.min(4, day)),
      accountId: cash.id,
      categoryId: cat.transport,
      description: 'Uber',
    }),
    mk({
      type: 'expense',
      amount: 132_000,
      occurredOn: inThis(Math.min(5, day)),
      cardId: credit.id,
      categoryId: cat.utilities,
      description: 'Internet + celular',
    }),
    mk({
      type: 'expense',
      amount: 78_500,
      occurredOn: inThis(Math.min(6, day)),
      cardId: credit.id,
      categoryId: cat.restaurant ?? cat.food,
      description: 'Restaurante',
    }),
    mk({
      type: 'transfer',
      amount: 500_000,
      occurredOn: inThis(Math.min(7, day)),
      accountId: checking.id,
      toAccountId: savings.id,
      description: 'Ahorro mensual',
    }),
    mk({
      type: 'pocket_allocate',
      amount: 300_000,
      occurredOn: inThis(Math.min(7, day)),
      pocketId: vacation.id,
      allocateDirection: 'in',
      description: 'Apartado vacaciones',
    }),
    mk({
      type: 'pocket_allocate',
      amount: 200_000,
      occurredOn: inThis(Math.min(8, day)),
      pocketId: emergency.id,
      allocateDirection: 'in',
      description: 'Fondo emergencia',
    }),
    mk({
      type: 'pocket_allocate',
      amount: 80_000,
      occurredOn: inThis(Math.min(9, day)),
      pocketId: gifts.id,
      allocateDirection: 'in',
      description: 'Regalos',
    }),
    mk({
      type: 'income',
      amount: 150_000,
      occurredOn: inThis(Math.min(10, day)),
      accountId: checking.id,
      categoryId: cat.otherIncome,
      description: 'Reembolso',
    }),
    mk({
      type: 'expense',
      amount: 62_000,
      occurredOn: inThis(day),
      cardId: credit.id,
      categoryId: cat.other,
      description: 'Farmacia',
    }),
  ]

  return {
    accounts: [checking, savings, cash],
    cards: [debit, credit],
    pockets: [vacation, emergency, gifts],
    movements,
  }
}
