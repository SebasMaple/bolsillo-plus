import type { CSSProperties, ReactNode } from 'react'
import { bankIdFromName, type BankId } from '../domain/banks'
import type { CardBrand } from '../domain/types'

function Badge({
  size,
  background,
  children,
  radius = 7,
}: {
  size: number
  background: string
  children: ReactNode
  radius?: number
}) {
  const style: CSSProperties = {
    width: size,
    height: size,
    background,
    borderRadius: radius,
    flexShrink: 0,
  }
  return (
    <span className="inline-flex items-center justify-center overflow-hidden" style={style}>
      {children}
    </span>
  )
}

function Letters({
  text,
  color = '#fff',
  size,
}: {
  text: string
  color?: string
  size: number
}) {
  return (
    <span
      style={{
        color,
        fontSize: Math.max(8, size * (text.length > 3 ? 0.26 : 0.36)),
        fontWeight: 800,
        letterSpacing: text.length > 3 ? -0.2 : 0.2,
        lineHeight: 1,
      }}
    >
      {text}
    </span>
  )
}

const BANK_BG: Record<BankId, string> = {
  bancolombia: '#FFD100',
  bogota: '#0033A0',
  davivienda: '#E10600',
  davibank: '#9B1B1B',
  bbva: '#072146',
  occidente: '#C8102E',
  popular: '#C8102E',
  avvillas: '#F36C21',
  scotiabank: '#EC111A',
  itau: '#EC7000',
  gnb: '#003366',
  nequi: '#5B2C6F',
  daviplata: '#E10600',
  dale: '#00A3E0',
  movii: '#00B4A0',
  agrario: '#007A33',
  cajasocial: '#003DA5',
  falabella: '#7AB800',
  serfinanza: '#E87722',
  lulo: '#C5E86C',
  nu: '#820AD1',
  rappi: '#FF441F',
  uala: '#3C2A7D',
  iris: '#5B4CFF',
  pichincha: '#FFCD00',
  bancoomeva: '#009A44',
  finandina: '#1B4F72',
  porvenir: '#00A651',
  proteccion: '#FF6200',
  colfondos: '#0057A8',
  skandia: '#6B2D7B',
  colpensiones: '#003B7A',
  tyba: '#1A1A2E',
  trii: '#00C853',
  credicorp: '#003DA5',
  valoresb: '#FFD100',
  other: '#5C6B66',
}

const BANK_LABEL: Record<BankId, string> = {
  bancolombia: 'B+',
  bogota: 'BdB',
  davivienda: 'Dv',
  davibank: 'Db',
  bbva: 'BBVA',
  occidente: 'Occ',
  popular: 'BP',
  avvillas: 'AV',
  scotiabank: 'Sc',
  itau: 'It',
  gnb: 'GNB',
  nequi: 'Nq',
  daviplata: 'Dp',
  dale: 'Da',
  movii: 'Mv',
  agrario: 'BA',
  cajasocial: 'CS',
  falabella: 'Fa',
  serfinanza: 'Sf',
  lulo: 'Lu',
  nu: 'nu',
  rappi: 'Ra',
  uala: 'Uá',
  iris: 'Ir',
  pichincha: 'Pi',
  bancoomeva: 'Co',
  finandina: 'Fn',
  porvenir: 'Po',
  proteccion: 'Pr',
  colfondos: 'Cf',
  skandia: 'Sk',
  colpensiones: 'Cp',
  tyba: 'Ty',
  trii: 'Tr',
  credicorp: 'Cc',
  valoresb: 'VB',
  other: '•',
}

const DARK_TEXT: BankId[] = ['bancolombia', 'lulo', 'pichincha', 'falabella', 'valoresb']

export function BankMark({ bank, size = 28 }: { bank: string; size?: number }) {
  const id = bankIdFromName(bank)
  if (id === 'davivienda' || id === 'daviplata') {
    return (
      <Badge size={size} background="#E10600">
        <svg viewBox="0 0 32 32" width={size * 0.7} height={size * 0.7} aria-hidden>
          <path d="M16 6c5 6 8 10 8 14a8 8 0 1 1-16 0c0-4 3-8 8-14z" fill="#fff" />
        </svg>
      </Badge>
    )
  }
  return (
    <Badge size={size} background={BANK_BG[id]}>
      <Letters
        text={BANK_LABEL[id]}
        color={DARK_TEXT.includes(id) ? '#1c2421' : '#fff'}
        size={size}
      />
    </Badge>
  )
}

export function CardBrandMark({ brand, size = 28 }: { brand: CardBrand | null; size?: number }) {
  if (brand === 'visa') {
    return (
      <Badge size={size} background="#1A1F71" radius={6}>
        <span
          style={{
            color: '#F7B600',
            fontSize: size * 0.32,
            fontWeight: 800,
            letterSpacing: 0.6,
          }}
        >
          VISA
        </span>
      </Badge>
    )
  }
  if (brand === 'mastercard') {
    return (
      <Badge size={size} background="#1c1c1c" radius={6}>
        <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
          <circle cx="12.5" cy="16" r="7" fill="#EB001B" />
          <circle cx="19.5" cy="16" r="7" fill="#F79E1B" />
          <path d="M16 10.6a7 7 0 0 1 0 10.8 7 7 0 0 1 0-10.8z" fill="#FF5F00" />
        </svg>
      </Badge>
    )
  }
  if (brand === 'amex') {
    return (
      <Badge size={size} background="#006FCF" radius={6}>
        <span
          style={{
            color: '#fff',
            fontSize: size * 0.26,
            fontWeight: 800,
            letterSpacing: 0.4,
          }}
        >
          AMEX
        </span>
      </Badge>
    )
  }
  return (
    <Badge size={size} background="#5C6B66" radius={6}>
      <Letters text="••" size={size} />
    </Badge>
  )
}
