import type { CardBrand } from './types'

/** Banks, wallets, AFPs, and other financial entities common in Colombia. */
export const COLOMBIAN_BANKS = [
  // ── Banks & wallets ───────────────────────────────────────────────────────
  { id: 'bancolombia', name: 'Bancolombia', aliases: ['bancolombia'] },
  { id: 'bogota', name: 'Banco de Bogotá', aliases: ['bogotá', 'bogota'] },
  { id: 'davivienda', name: 'Davivienda', aliases: ['davivienda'] },
  // Davibank = ex-Scotiabank Colpatria; still a separate entity from Davivienda.
  { id: 'davibank', name: 'Davibank', aliases: ['davibank', 'davi bank'] },
  { id: 'bbva', name: 'BBVA', aliases: ['bbva'] },
  { id: 'occidente', name: 'Banco de Occidente', aliases: ['occidente'] },
  { id: 'popular', name: 'Banco Popular', aliases: ['popular'] },
  { id: 'avvillas', name: 'Banco AV Villas', aliases: ['av villas', 'avvillas'] },
  { id: 'scotiabank', name: 'Scotiabank Colpatria', aliases: ['scotiabank', 'colpatria'] },
  { id: 'itau', name: 'Itaú', aliases: ['itaú', 'itau'] },
  { id: 'gnb', name: 'GNB Sudameris', aliases: ['gnb', 'sudameris'] },
  { id: 'nequi', name: 'Nequi', aliases: ['nequi'] },
  { id: 'daviplata', name: 'Daviplata', aliases: ['daviplata'] },
  { id: 'dale', name: 'Dale!', aliases: ['dale'] },
  { id: 'movii', name: 'Movii', aliases: ['movii', 'moví'] },
  { id: 'agrario', name: 'Banco Agrario', aliases: ['agrario'] },
  { id: 'cajasocial', name: 'Banco Caja Social', aliases: ['caja social'] },
  { id: 'falabella', name: 'Banco Falabella', aliases: ['falabella'] },
  { id: 'serfinanza', name: 'Banco Serfinanza', aliases: ['serfinanza'] },
  { id: 'lulo', name: 'Lulo Bank', aliases: ['lulo'] },
  { id: 'nu', name: 'Nu', aliases: ['nu', 'nubank'] },
  { id: 'rappi', name: 'RappiCard', aliases: ['rappi', 'rappicard'] },
  { id: 'uala', name: 'Ualá', aliases: ['ualá', 'uala'] },
  { id: 'iris', name: 'Iris', aliases: ['iris'] },
  { id: 'pichincha', name: 'Banco Pichincha', aliases: ['pichincha'] },
  { id: 'bancoomeva', name: 'Bancoomeva', aliases: ['bancoomeva', 'coomeva'] },
  { id: 'finandina', name: 'Banco Finandina', aliases: ['finandina'] },

  // ── Pensions & investment ─────────────────────────────────────────────────
  { id: 'porvenir', name: 'Porvenir', aliases: ['porvenir'] },
  { id: 'proteccion', name: 'Protección', aliases: ['protección', 'proteccion'] },
  { id: 'colfondos', name: 'Colfondos', aliases: ['colfondos'] },
  { id: 'skandia', name: 'Skandia', aliases: ['skandia'] },
  { id: 'colpensiones', name: 'Colpensiones', aliases: ['colpensiones'] },
  { id: 'tyba', name: 'Tyba', aliases: ['tyba'] },
  { id: 'trii', name: 'Trii', aliases: ['trii'] },
  { id: 'credicorp', name: 'Credicorp Capital', aliases: ['credicorp'] },
  { id: 'valoresb', name: 'Valores Bancolombia', aliases: ['valores bancolombia', 'valores'] },
] as const

export type BankId = (typeof COLOMBIAN_BANKS)[number]['id'] | 'other'

export const CARD_BRANDS: CardBrand[] = ['visa', 'mastercard', 'amex', 'other']

export function bankIdFromName(name: string): BankId {
  const n = name.trim().toLowerCase()
  if (!n) return 'other'
  // Prefer exact name / exact alias before substring matches.
  const exact = COLOMBIAN_BANKS.find(
    (bank) => bank.name.toLowerCase() === n || bank.aliases.some((alias) => alias === n),
  )
  if (exact) return exact.id
  const found = COLOMBIAN_BANKS.find((bank) =>
    bank.aliases.some((alias) => alias.length >= 4 && n.includes(alias)),
  )
  return found?.id ?? 'other'
}
