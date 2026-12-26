// The script and the direction of a language.
import { describe, expect, it } from 'vitest'
import { isInScriptOf, languageDirection } from './language'

const ARABIC = '\u0634\u0627\u0631\u0639'
const JAPANESE = '\u4e2d\u592e\u533a\u9280\u5ea7'

describe('The direction of a language', () => {
  it.each(['ar', 'ar-EG', 'fa', 'ur', 'he', 'yi', 'ckb', 'dv', 'pa-PK', 'az-Arab', 'ur-Aran', 'syr-Syrj'])('%s is right-to-left', (tag) => {
    expect(languageDirection(tag)).toBe('rtl')
  })
  it.each(['en', 'ja', 'zh-Hant', 'ko', 'az', 'pa', 'ar-Latn', 'sr', 'ja-Hrkt', 'de-Latf'])('%s is left-to-right', (tag) => {
    expect(languageDirection(tag)).toBe('ltr')
  })
  it('no language and a tag that is not correct have none', () => {
    expect([undefined, '', 'en_US', 'xx'].map(languageDirection)).toEqual([undefined, undefined, undefined, undefined])
  })
})

describe('A text in the script of a language', () => {
  it.each([
    ['ja', JAPANESE],
    ['ja', '\u306f\u306a\u3053'],
    ['ja', '\u30a2\u30d1\u30fc\u30c8 3-5'],
    ['zh-Hant', JAPANESE],
    ['ko', '\uc11c\uc6b8'],
    ['ar', `12 ${ARABIC}`],
    ['ru', '\u041c\u043e\u0441\u043a\u0432\u0430'],
    ['de', 'Hauptstra\u00dfe 5'],
    ['ur-Aran', ARABIC],
    ['ja-Hrkt', '\u30a2\u30d1\u30fc\u30c8'],
  ])('%s: %s', (tag, text) => {
    expect(isInScriptOf(tag, text)).toBe(true)
  })
  it.each([
    ['ja', '104-0061'],
    ['ja', 'Ginza 4-5-6'],
    ['ja', ARABIC],
    ['ar', '\u0661\u0662\u0663'],
    ['ar', JAPANESE],
    ['de', '10115'],
    ['ur-Aran', 'Main street'],
    ['ja-Hrkt', JAPANESE],
    ['ja', ''],
  ])('not %s: %s', (tag, text) => {
    expect(isInScriptOf(tag, text)).toBe(false)
  })
  it('for a tag that is not correct, each letter is a letter of the language', () => {
    expect([isInScriptOf('en_US', 'Main street'), isInScriptOf('en_US', '12')]).toEqual([true, false])
  })
})
