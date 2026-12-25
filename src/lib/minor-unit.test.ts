// The tests of the minor unit of a currency.
import { describe, expect, it } from 'vitest'
import { minorDigits } from './minor-unit'

describe('the minor unit of a currency', () => {
  it('has the count of decimal digits of ISO 4217', () => {
    const digits = { EUR: 2, USD: 2, GHS: 2, JPY: 0, XOF: 0, UGX: 0, KWD: 3, TND: 3, CLF: 4, eur: 2, jpy: 0 }
    expect(Object.fromEntries(Object.keys(digits).map((code) => [code, minorDigits(code)]))).toEqual(digits)
  })
  it('does not have the count of the browser, which is 0 for these currencies in Chrome and 2 in Safari', () => {
    for (const code of ['AFN', 'ALL', 'COP', 'HUF', 'IDR', 'IRR', 'KPW', 'LAK', 'LBP', 'MGA', 'MMK', 'PKR', 'RSD', 'SLL', 'SOS', 'SYP', 'YER']) {
      expect([code, minorDigits(code)]).toEqual([code, 2])
    }
    expect(minorDigits('IQD')).toBe(3)
  })
})
