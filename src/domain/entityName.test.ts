import { describe, expect, it } from 'vitest'
import { defaultAccountName, defaultCardName, resolveEntityName } from './entityName'

describe('defaultAccountName', () => {
  it('uses the type label for cash', () => {
    expect(
      defaultAccountName({ type: 'cash', bank: null, lastFour: null, typeLabel: 'Efectivo' }),
    ).toBe('Efectivo')
  })

  it('joins bank and last four', () => {
    expect(
      defaultAccountName({
        type: 'savings',
        bank: 'Bancolombia',
        lastFour: '1234',
        typeLabel: 'Ahorros',
      }),
    ).toBe('Bancolombia · 1234')
  })

  it('falls back to bank alone when digits are missing', () => {
    expect(
      defaultAccountName({
        type: 'checking',
        bank: 'Nequi',
        lastFour: null,
        typeLabel: 'Corriente',
      }),
    ).toBe('Nequi')
  })
})

describe('defaultCardName', () => {
  it('joins brand and last four', () => {
    expect(
      defaultCardName({
        brand: 'visa',
        lastFour: '9876',
        brandLabel: 'Visa',
        bank: 'Bancolombia',
      }),
    ).toBe('Visa · 9876')
  })

  it('falls back to bank when brand label is empty', () => {
    expect(
      defaultCardName({
        brand: 'other',
        lastFour: '1111',
        brandLabel: '',
        bank: 'Nu',
      }),
    ).toBe('Nu · 1111')
  })
})

describe('resolveEntityName', () => {
  it('prefers a familiar name when present', () => {
    expect(resolveEntityName('  Nómina  ', 'Bancolombia · 1234')).toBe('Nómina')
  })

  it('uses the fallback when familiar is blank', () => {
    expect(resolveEntityName('   ', 'Visa · 9876')).toBe('Visa · 9876')
  })
})
