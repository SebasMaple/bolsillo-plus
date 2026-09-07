import type {
  Account,
  Card,
  Category,
  Company,
  Membership,
  Movement,
  Pocket,
  Property,
} from './types'
import { POCKET_COLORS } from './types'
import { newId, nowIso } from './ids'
import { addMonths, monthBounds, monthKey, zonedYmd } from './periods'

/** Stable synthetic userId for the second demo household member (local DEV only). */
export const DEMO_PARTNER_USER_ID = 'demo-partner'

export interface DemoSeed {
  memberships: Membership[]
  accounts: Account[]
  cards: Card[]
  pockets: Pocket[]
  properties: Property[]
  companies: Company[]
  movements: Movement[]
}

/** Builds a realistic 2-person household snapshot for local debugging (integer COP pesos). */
export function buildDemoSeed(input: {
  householdId: string
  userId: string
  /** Locale for the synthetic partner membership. */
  locale: 'es' | 'en'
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

  const partner: Membership = {
    householdId: input.householdId,
    userId: DEMO_PARTNER_USER_ID,
    displayName: 'Adriana Guzmán',
    friendlyName: 'Adri',
    locale: input.locale,
    createdAt: now,
    updatedAt: now,
  }

  // —— You (current user) ——
  const myChecking: Account = {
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
  const myCash: Account = {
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

  // —— Partner (Adri) ——
  const partnerSavings: Account = {
    id: newId(),
    householdId: input.householdId,
    name: 'Ahorros Adri',
    type: 'savings',
    bank: 'Bancolombia',
    lastFour: '3390',
    openingBalance: 1_850_000,
    ownerUserId: DEMO_PARTNER_USER_ID,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const partnerPension: Account = {
    id: newId(),
    householdId: input.householdId,
    name: 'Pensión Adri',
    type: 'savings',
    bank: 'Davivienda',
    lastFour: '8841',
    openingBalance: 12_400_000,
    ownerUserId: DEMO_PARTNER_USER_ID,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const partnerInvestments: Account = {
    id: newId(),
    householdId: input.householdId,
    name: 'Inversiones Adri',
    type: 'investment',
    bank: 'Porvenir',
    lastFour: null,
    openingBalance: 28_750_000,
    ownerUserId: DEMO_PARTNER_USER_ID,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }

  // —— Shared household ——
  const sharedSavings: Account = {
    id: newId(),
    householdId: input.householdId,
    name: 'Ahorros juntos',
    type: 'savings',
    bank: 'Nequi',
    lastFour: '0193',
    openingBalance: 8_200_000,
    ownerUserId: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }

  const myDebit: Card = {
    id: newId(),
    householdId: input.householdId,
    name: 'Débito nómina',
    bank: 'Bancolombia',
    kind: 'debit',
    brand: 'visa',
    lastFour: '4821',
    creditLimit: null,
    minUsesPerPeriod: null,
    linkedAccountId: myChecking.id,
    openingBalance: 0,
    ownerUserId: input.userId,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const myCredit: Card = {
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
  const partnerDebit: Card = {
    id: newId(),
    householdId: input.householdId,
    name: 'Débito Adri',
    bank: 'Bancolombia',
    kind: 'debit',
    brand: 'mastercard',
    lastFour: '3390',
    creditLimit: null,
    minUsesPerPeriod: null,
    linkedAccountId: partnerSavings.id,
    openingBalance: 0,
    ownerUserId: DEMO_PARTNER_USER_ID,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const partnerCredit: Card = {
    id: newId(),
    householdId: input.householdId,
    name: 'Mastercard Adri',
    bank: 'Bancolombia',
    kind: 'credit',
    brand: 'mastercard',
    lastFour: '5512',
    creditLimit: 8_000_000,
    minUsesPerPeriod: 2,
    linkedAccountId: null,
    openingBalance: -420_000,
    ownerUserId: DEMO_PARTNER_USER_ID,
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

  const kiaPicanto: Property = {
    id: newId(),
    householdId: input.householdId,
    name: 'Kia Picanto',
    kind: 'car',
    value: 55_000_000,
    ownerUserId: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }

  const mapleHub: Company = {
    id: newId(),
    householdId: input.householdId,
    name: 'MapleHub SAS',
    taxId: '901676855-1',
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  }

  const mk = (
    createdBy: string,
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
    createdBy,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
    accountId: null,
    toAccountId: null,
    cardId: null,
    pocketId: null,
    categoryId: null,
    companyId: null,
    allocateDirection: null,
    description: '',
    ...partial,
  })

  const me = input.userId
  const adri = DEMO_PARTNER_USER_ID

  const movements: Movement[] = [
    // —— Previous month: you ——
    mk(me, {
      type: 'income',
      amount: 4_800_000,
      occurredOn: inPrev(1),
      accountId: myChecking.id,
      categoryId: cat.salary,
      description: 'Nómina',
    }),
    mk(me, {
      type: 'expense',
      amount: 1_200_000,
      occurredOn: inPrev(5),
      accountId: myChecking.id,
      categoryId: cat.housing,
      description: 'Arriendo',
    }),
    mk(me, {
      type: 'expense',
      amount: 186_500,
      occurredOn: inPrev(8),
      accountId: myChecking.id,
      cardId: myDebit.id,
      categoryId: cat.groceries ?? cat.food,
    }),
    mk(me, {
      type: 'expense',
      amount: 95_000,
      occurredOn: inPrev(12),
      cardId: myCredit.id,
      categoryId: cat.leisure,
      description: 'Cine',
    }),
    mk(me, {
      type: 'pocket_allocate',
      amount: 400_000,
      occurredOn: inPrev(15),
      pocketId: vacation.id,
      allocateDirection: 'in',
      description: 'Apartado vacaciones',
    }),

    // —— Previous month: Adri ——
    mk(adri, {
      type: 'income',
      amount: 3_600_000,
      occurredOn: inPrev(1),
      accountId: partnerSavings.id,
      categoryId: cat.salary,
      description: 'Nómina Adri',
    }),
    mk(adri, {
      type: 'expense',
      amount: 142_000,
      occurredOn: inPrev(7),
      accountId: partnerSavings.id,
      cardId: partnerDebit.id,
      categoryId: cat.groceries ?? cat.food,
      description: 'Mercado Éxito',
    }),
    mk(adri, {
      type: 'expense',
      amount: 68_000,
      occurredOn: inPrev(14),
      cardId: partnerCredit.id,
      categoryId: cat.restaurant ?? cat.food,
      description: 'Almuerzo',
    }),
    mk(adri, {
      type: 'transfer',
      amount: 300_000,
      occurredOn: inPrev(20),
      accountId: partnerSavings.id,
      toAccountId: sharedSavings.id,
      description: 'Aporte ahorros',
    }),
    mk(adri, {
      type: 'transfer',
      amount: 200_000,
      occurredOn: inPrev(25),
      accountId: partnerSavings.id,
      toAccountId: partnerPension.id,
      description: 'Aporte pensión',
    }),

    // —— This month: you ——
    mk(me, {
      type: 'income',
      amount: 4_800_000,
      occurredOn: inThis(1),
      accountId: myChecking.id,
      categoryId: cat.salary,
      description: 'Nómina',
    }),
    mk(me, {
      type: 'expense',
      amount: 1_200_000,
      occurredOn: inThis(2),
      accountId: myChecking.id,
      categoryId: cat.housing,
      description: 'Arriendo',
    }),
    mk(me, {
      type: 'expense',
      amount: 245_800,
      occurredOn: inThis(Math.min(3, day)),
      accountId: myChecking.id,
      cardId: myDebit.id,
      categoryId: cat.groceries ?? cat.food,
      description: 'Mercado Jumbo',
    }),
    mk(me, {
      type: 'expense',
      amount: 48_000,
      occurredOn: inThis(Math.min(4, day)),
      accountId: myCash.id,
      categoryId: cat.transport,
      description: 'Uber',
    }),
    mk(me, {
      type: 'expense',
      amount: 132_000,
      occurredOn: inThis(Math.min(5, day)),
      cardId: myCredit.id,
      categoryId: cat.utilities,
      description: 'Internet + celular',
    }),
    mk(me, {
      type: 'expense',
      amount: 78_500,
      occurredOn: inThis(Math.min(6, day)),
      cardId: myCredit.id,
      categoryId: cat.restaurant ?? cat.food,
      description: 'Restaurante',
    }),
    mk(me, {
      type: 'transfer',
      amount: 500_000,
      occurredOn: inThis(Math.min(7, day)),
      accountId: myChecking.id,
      toAccountId: sharedSavings.id,
      description: 'Ahorro mensual',
    }),
    mk(me, {
      type: 'pocket_allocate',
      amount: 300_000,
      occurredOn: inThis(Math.min(7, day)),
      pocketId: vacation.id,
      allocateDirection: 'in',
      description: 'Apartado vacaciones',
    }),
    mk(me, {
      type: 'pocket_allocate',
      amount: 200_000,
      occurredOn: inThis(Math.min(8, day)),
      pocketId: emergency.id,
      allocateDirection: 'in',
      description: 'Fondo emergencia',
    }),
    mk(me, {
      type: 'pocket_allocate',
      amount: 80_000,
      occurredOn: inThis(Math.min(9, day)),
      pocketId: gifts.id,
      allocateDirection: 'in',
      description: 'Regalos',
    }),
    mk(me, {
      type: 'income',
      amount: 150_000,
      occurredOn: inThis(Math.min(10, day)),
      accountId: myChecking.id,
      categoryId: cat.otherIncome,
      description: 'Reembolso',
    }),
    mk(me, {
      type: 'expense',
      amount: 62_000,
      occurredOn: inThis(day),
      cardId: myCredit.id,
      categoryId: cat.other,
      description: 'Farmacia',
    }),

    // —— This month: Adri ——
    mk(adri, {
      type: 'income',
      amount: 3_600_000,
      occurredOn: inThis(1),
      accountId: partnerSavings.id,
      categoryId: cat.salary,
      description: 'Nómina Adri',
    }),
    mk(adri, {
      type: 'expense',
      amount: 600_000,
      occurredOn: inThis(2),
      accountId: partnerSavings.id,
      categoryId: cat.housing,
      description: 'Mitad arriendo',
    }),
    mk(adri, {
      type: 'expense',
      amount: 198_400,
      occurredOn: inThis(Math.min(4, day)),
      accountId: partnerSavings.id,
      cardId: partnerDebit.id,
      categoryId: cat.groceries ?? cat.food,
      description: 'Mercado Carulla',
    }),
    mk(adri, {
      type: 'expense',
      amount: 35_000,
      occurredOn: inThis(Math.min(5, day)),
      accountId: partnerSavings.id,
      categoryId: cat.transport,
      description: 'TransMilenio',
    }),
    mk(adri, {
      type: 'expense',
      amount: 110_000,
      occurredOn: inThis(Math.min(6, day)),
      cardId: partnerCredit.id,
      categoryId: cat.utilities,
      description: 'Gas + agua',
    }),
    mk(adri, {
      type: 'expense',
      amount: 89_000,
      occurredOn: inThis(Math.min(8, day)),
      cardId: partnerCredit.id,
      categoryId: cat.leisure,
      description: 'Yoga',
    }),
    mk(adri, {
      type: 'transfer',
      amount: 400_000,
      occurredOn: inThis(Math.min(9, day)),
      accountId: partnerSavings.id,
      toAccountId: sharedSavings.id,
      description: 'Aporte ahorros',
    }),
    mk(adri, {
      type: 'transfer',
      amount: 250_000,
      occurredOn: inThis(Math.min(10, day)),
      accountId: partnerSavings.id,
      toAccountId: partnerInvestments.id,
      description: 'Aporte Porvenir',
    }),
    mk(adri, {
      type: 'pocket_allocate',
      amount: 150_000,
      occurredOn: inThis(Math.min(10, day)),
      pocketId: vacation.id,
      allocateDirection: 'in',
      description: 'Apartado vacaciones Adri',
    }),
    mk(adri, {
      type: 'expense',
      amount: 54_500,
      occurredOn: inThis(day),
      cardId: partnerCredit.id,
      categoryId: cat.restaurant ?? cat.food,
      description: 'Café',
    }),
  ]

  return {
    memberships: [partner],
    accounts: [
      myChecking,
      myCash,
      partnerSavings,
      partnerPension,
      partnerInvestments,
      sharedSavings,
    ],
    cards: [myDebit, myCredit, partnerDebit, partnerCredit],
    pockets: [vacation, emergency, gifts],
    properties: [kiaPicanto],
    companies: [mapleHub],
    movements,
  }
}
