import type { CardBrand } from './types'

export const COLOMBIAN_BANKS = [
  { id: 'bancolombia', name: 'Bancolombia', aliases: ['bancolombia'] },
  { id: 'bogota', name: 'Banco de Bogotá', aliases: ['bogotá', 'bogota'] },
  { id: 'davivienda', name: 'Davivienda', aliases: ['davivienda'] },
  { id: 'bbva', name: 'BBVA', aliases: ['bbva'] },
  { id: 'occidente', name: 'Banco de Occidente', aliases: ['occidente'] },
  { id: 'popular', name: 'Banco Popular', aliases: ['popular'] },
  { id: 'avvillas', name: 'Banco AV Villas', aliases: ['av villas', 'avvillas'] },
  { id: 'scotiabank', name: 'Scotiabank Colpatria', aliases: ['scotiabank', 'colpatria'] },
  { id: 'itau', name: 'Itaú', aliases: ['itaú', 'itau'] },
  { id: 'nequi', name: 'Nequi', aliases: ['nequi'] },
  { id: 'daviplata', name: 'Daviplata', aliases: ['daviplata'] },
  { id: 'agrario', name: 'Banco Agrario', aliases: ['agrario'] },
  { id: 'cajasocial', name: 'Banco Caja Social', aliases: ['caja social'] },
  { id: 'falabella', name: 'Banco Falabella', aliases: ['falabella'] },
  { id: 'lulo', name: 'Lulo Bank', aliases: ['lulo'] },
  { id: 'nu', name: 'Nu', aliases: ['nu', 'nubank'] },
  { id: 'rappi', name: 'RappiCard', aliases: ['rappi'] },
  { id: 'pichincha', name: 'Banco Pichincha', aliases: ['pichincha'] },
  { id: 'bancoomeva', name: 'Bancoomeva', aliases: ['bancoomeva', 'coomeva'] },
  { id: 'finandina', name: 'Banco Finandina', aliases: ['finandina'] },
] as const

export type BankId = (typeof COLOMBIAN_BANKS)[number]['id'] | 'other'

export const CARD_BRANDS: CardBrand[] = ['visa', 'mastercard', 'amex', 'other']

export function bankIdFromName(name: string): BankId {
  const n = name.trim().toLowerCase()
  if (!n) return 'other'
  const found = COLOMBIAN_BANKS.find(
    (bank) => bank.name.toLowerCase() === n || bank.aliases.some((alias) => n.includes(alias)),
  )
  return found?.id ?? 'other'
}
