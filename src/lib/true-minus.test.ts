// The tests of the sign of a negative number.
import { describe, expect, it } from 'vitest'
import { numberText, textWithTrueMinus, trueMinus } from './true-minus'

const write = (locale: string, options?: Intl.NumberFormatOptions, value = -1234.5) => numberText(new Intl.NumberFormat(locale, options), value)

describe('the true minus sign', () => {
  it('replaces only the hyphen of Intl: the digits, the place of the sign, and the marks for the direction stay', () => {
    for (const locale of ['en', 'de', 'fr', 'es', 'hi', 'he', 'ar-EG', 'fa', 'sv', 'fy', 'en-IN', 'ur']) {
      for (const options of [{}, { style: 'currency', currency: 'EUR' }, { style: 'percent' }, { style: 'unit', unit: 'celsius' }] as const) {
        const own = new Intl.NumberFormat(locale, options).format(-1234.5)
        const text = write(locale, options)
        expect(text, `${locale} ${JSON.stringify(options)}`).toBe(own.replace('-', '\u2212'))
        expect(text).toContain('\u2212')
      }
    }
    expect(write('he')).toBe('\u200e\u22121,234.5')
    expect(write('sv')).toBe(new Intl.NumberFormat('sv').format(-1234.5))
  })

  it('does not change a number with no minus sign, and it changes a negative exponent', () => {
    expect([write('en', {}, 12), write('en', { signDisplay: 'exceptZero' }, 12), write('en', { style: 'currency', currency: 'USD', currencySign: 'accounting' }, -5)]).toEqual(['12', '+12', '($5.00)'])
    expect(write('en', { notation: 'scientific' }, 0.00012)).toBe('1.2E\u22124')
  })

  it('gives a number that is zero no sign, also when it is zero only after it is rounded, in each language', () => {
    const whole = { maximumFractionDigits: 0 } as const
    // Swedish and Persian have the true minus sign from Intl. The Chinese numerals are not decimal digits of Unicode.
    for (const locale of ['en', 'de', 'he', 'ar-EG', 'fa', 'sv', 'fy', 'nl', 'de-CH', 'hi', 'zh-u-nu-hanidec']) {
      for (const options of [whole, { style: 'currency', currency: 'EUR' }, { style: 'percent' }, { notation: 'compact', ...whole }, { style: 'unit', unit: 'celsius', ...whole }] as const) {
        const zero = new Intl.NumberFormat(locale, options).format(0)
        for (const value of [-0, -0.004]) expect(write(locale, options, value), `${locale} ${JSON.stringify(options)} ${value}`).toBe(zero)
        expect(write(locale, options, -7), locale).toContain('\u2212')
      }
    }
    expect([write('en', { style: 'currency', currency: 'USD', currencySign: 'accounting' }, -0), write('en', { maximumFractionDigits: 1 }, -0.05), write('en', {}, Number.NEGATIVE_INFINITY)]).toEqual(['$0.00', '\u22120.1', '\u2212\u221e'])
  })

  it('gives no plus sign to a negative number that is rounded to zero, when the app asks for a sign before each number', () => {
    for (const locale of ['en', 'de', 'he', 'ar-EG', 'fa', 'sv', 'nl']) {
      for (const options of [{ style: 'percent' }, { style: 'currency', currency: 'EUR' }, { style: 'unit', unit: 'celsius', maximumFractionDigits: 0 }] as const) {
        const [text, always] = [new Intl.NumberFormat(locale, options).format(0), { ...options, signDisplay: 'always' } as const]
        // The marks for the direction can be different from those of a number with no sign.
        const plain = (value: number) => write(locale, always, value).replace(/\p{Cf}/gu, '')
        expect([plain(-0.004), plain(-0)], `${locale} ${JSON.stringify(options)}`).toEqual(Array(2).fill(text.replace(/\p{Cf}/gu, '')))
      }
    }
    // The sign of the other numbers is the choice of the app.
    expect([0, 0.004, 0.05, -0.05].map((value) => write('en', { style: 'percent', signDisplay: 'always' }, value))).toEqual(['+0%', '+0%', '+5%', '\u22125%'])
  })

  it('does not change a hyphen that is not the sign', () => {
    const parts: Intl.NumberFormatPart[] = [{ type: 'minusSign', value: '-' }, { type: 'integer', value: '5' }, { type: 'literal', value: '-' }]
    expect(trueMinus(parts).map((part) => part.value)).toEqual(['\u2212', '5', '-'])
    expect(parts[0]?.value).toBe('-')
  })

  it('finds the sign of a text: before a number or its currency, after the currency, and after an amount', () => {
    const changed = [
      ...['-5', '- 5', '-12%', '-%12', '-\u20ac1,240.00', '-US$5', '-EUR 5', '-F\u202fCFA\u00a05', '-B/.\u00a05.00', '-.5', '\u200e-5', '\u061c-\u0665'],
      ...['\u20ac\u00a0-5,00', 'US$\u00a0-5', 'CHF\u00a0-5', 'F\u202fCFA\u00a0-5', '$-5.00', 'CHF-5', 'Fr.-5.00', "EUR-1'240.50", '\u20ac\u00a01.240,50-'],
    ]
    expect(changed.map(textWithTrueMinus)).toEqual(changed.map((text) => text.replace('-', '\u2212')))
    const same = [
      ...['', '-', '--', '5', '5 - 3', '10-20', '+8%', '\u22125', 'A-5', '- not known', '- item 5', '2026-10-28', '28-Oct-2026', '555-0134'],
      // TOP and COP are also codes of currencies. In the amount \u20ac 50,- the hyphen tells that there are no cents.
      ...['INV-100', 'TOP-10', 'COP-28', '\u20ac 50,-', 'Grade 5-'],
    ]
    expect(same.map(textWithTrueMinus)).toEqual(same)
  })

  it('gives each number of a text the same sign, when the first number has it', () => {
    const changed = ['-$1,240 (-12%)', '-5 (-3%)', '-5\u00b0C / -10\u00b0C', '-5 to -3', '-US$5 to -US$3', '\u20ac\u00a0-5,00 (-3%)', '\u22125 (-3%)', '-5 (-%3)']
    // Each format of a currency, with two amounts.
    changed.push('-R$\u00a05,00 (-R$\u00a03,00)', '-GHS\u00a05.00 (-GHS\u00a03.00)', '-F\u202fCFA\u00a05 (-F\u202fCFA\u00a03)', '-Fr.\u00a05.00 (-Fr.\u00a03.00)', 'CHF-5.00 (CHF-3.00)')
    expect(changed.map(textWithTrueMinus)).toEqual(changed.map((text) => text.replaceAll('-', '\u2212')))
    // A range, a date, and a code after the number stay. With no sign at the first number, the text stays as it is.
    expect(textWithTrueMinus('-5 (10-20, 2026-10-28, INV-7, 24-hour, -v2)')).toBe('\u22125 (10-20, 2026-10-28, INV-7, 24-hour, -v2)')
    const same = ['+5 (-3%)', 'Floors 5, -2']
    expect(same.map(textWithTrueMinus)).toEqual(same)
  })
})
