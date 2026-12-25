// The tests of the reader and of the writer of amounts (contract: text-field, the clauses text-field/money-*). The signs of a
// different script are escapes, because an editor can show them in a different sequence.
import { describe, expect, it } from 'vitest'
import { currencyAffix, formatMinor, parseMinor } from './text-field.amount'

type Row = readonly [text: string, currency: string, locale: string, minor: number | null]
const read = (rows: readonly Row[]) => rows.map(([text, currency, locale]) => [text, currency, locale, parseMinor(text, currency, locale)])

describe('the text of an amount', () => {
  it('text-field/money-currency: the count of decimal digits is the count of ISO 4217, not the count of the browser', () => {
    const rows: Row[] = [
      ['2500', 'PKR', 'en-PK', 250000],
      ['2500', 'HUF', 'hu', 250000],
      ['2500', 'IQD', 'en', 2500000],
      ['2500', 'JPY', 'en', 2500],
      ['2500', 'CLF', 'en', 25000000],
    ]
    expect(read(rows)).toEqual(rows)
    expect([formatMinor(250000, 'PKR', 'en'), formatMinor(2500000, 'IQD', 'en'), formatMinor(2500, 'JPY', 'en')]).toEqual(['2,500.00', '2,500.000', '2,500'])
    expect([currencyAffix('PKR', 'en').sample, currencyAffix('IQD', 'en').sample, currencyAffix('JPY', 'en').sample]).toEqual(['0.00', '0.000', '0'])
  })

  it('text-field/money-input: with Latin digits, the signs are the signs of the locale for these digits', () => {
    const rows: Row[] = [
      // Intl writes 25,000.000 in each of these locales.
      ['25,000', 'KWD', 'ar-KW', 25000000],
      ['25,000.500', 'KWD', 'ar-KW', 25000500],
      ['1.234', 'KWD', 'ar-KW', 1234],
      ['25,000', 'EGP', 'ar-EG', 2500000],
      ['25,000', 'INR', 'ur-IN', 2500000],
      // With the Arabic digits, a Latin comma can be the group sign or the decimal sign.
      ['\u0662\u0665,\u0660\u0660\u0660', 'KWD', 'ar-KW', null],
      ['\u0662\u0665,\u0665\u0660', 'EGP', 'ar-EG', 2550],
      ['\u0662\u0665\u066c\u0660\u0660\u0660\u066b\u0665\u0660\u0660', 'KWD', 'ar-KW', 25000500],
    ]
    expect(read(rows)).toEqual(rows)
  })

  it('text-field/money-input: the symbol with a period, the full-width signs, and the signs that a user cannot see', () => {
    const rows: Row[] = [
      ['Rs.1,250', 'MUR', 'en-MU', 125000],
      ['Rs. 50', 'MUR', 'en-MU', 5000],
      ['S/.50.00', 'PEN', 'es-PE', 5000],
      ['50 kr.', 'NOK', 'nb', 5000],
      ['50 kr', 'DKK', 'da', 5000],
      ['kr.50', 'DKK', 'da', 5000],
      ['\u00a52,500', 'JPY', 'ja', 2500],
      ['\uffe525.50', 'CNY', 'zh-CN', 2550],
      ['\uff12\uff0c\uff15\uff10\uff10', 'JPY', 'ja', 2500],
      ['\u202d25.50\u202c', 'EUR', 'en', 2550],
      ['25\u200b000', 'EUR', 'en', 2500000],
      // This mark shows the digits in the opposite sequence.
      ['\u202e25.50', 'EUR', 'en', null],
      // A raised digit is not a part of the amount.
      ['25.50\u00b2', 'EUR', 'en', null],
    ]
    expect(read(rows)).toEqual(rows)
  })

  it('text-field/money-meaning: a text with two meanings is not an amount', () => {
    const rows: Row[] = [
      // 50, or 0.50: the period is a part of the short name, or it is the decimal sign.
      ['S/.50', 'PEN', 'es-PE', null],
      ['Rs.50', 'MUR', 'en-MU', null],
      ['kr.50', 'NOK', 'nb', null],
      ['EUR.50', 'EUR', 'en', null],
      ['$.50', 'USD', 'en-US', 50],
      // 25, or 25 thousand: in France, the point is not the group sign, and not the decimal sign.
      ['25.000', 'KWD', 'fr', null],
      ['25.5', 'KWD', 'fr', 25500],
      ['25,000', 'KWD', 'fr', 25000],
      // In 50,- the hyphen tells that there are no cents.
      ['50,-', 'EUR', 'fy', null],
      ['50,00-', 'EUR', 'fy', -5000],
      // A short symbol can be a different currency.
      ['$25', 'HKD', 'en-HK', null],
      ['HK$25', 'HKD', 'en-HK', 2500],
    ]
    expect(read(rows)).toEqual(rows)
  })

  it('text-field/money-input: the field reads each amount that it writes, also with rare signs and rare groups', () => {
    const wrong: string[] = []
    for (const locale of ['nqo', 'ff-Adlm', 'tok', 'ks', 'ps', 'dz', 'ckb', 'fy', 'pt-CV', 'da', 'es-PE', 'ar-MA']) {
      for (const currency of ['EUR', 'JPY', 'KWD', 'CVE', 'PKR', 'PEN']) {
        for (const minor of [0, 5, 123450, -123450, 1234567890]) {
          const text = formatMinor(minor, currency, locale)
          if (parseMinor(text, currency, locale) !== minor) wrong.push(`${locale} ${currency} ${minor}: ${text}`)
        }
      }
    }
    expect(wrong).toEqual([])
  })
})
