// The number of the phone field (contract: ir/contracts/phone-field.json): the parse of the typed text, the format, and
// the count of digits. libphonenumber-js/min has the smallest data that gives the lengths and the groups of each country.
import {
  AsYouType,
  type CountryCode,
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  isSupportedCountry,
  Metadata,
  parsePhoneNumberFromString,
  type PhoneNumber,
} from 'libphonenumber-js/min'
import data from 'libphonenumber-js/min/metadata'
import examples from 'libphonenumber-js/mobile/examples'
import { latinDigit } from '../code-entry/code-entry.digits'

/** The maximum count of digits of a number in E.164, with the country code (phone-field/value). */
const E164_DIGITS = 15

/**
 * The text with the digits 0 to 9 and with the usual signs (phone-field/signs). A copy from a list of contacts or from a
 * right-to-left page can have signs that do not show, for example for the direction.
 */
export const toLatin = (text: string): string => text.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/\p{Nd}/gu, latinDigit).trim()

/** The country code of a region, for example "49" for "DE". */
export const callingCode = (country: string): string => getCountryCallingCode(country as CountryCode)
export const isCountry = (country: string | undefined): country is string => country !== undefined && isSupportedCountry(country)
/** All the regions with a country code. */
export const allCountries = (): readonly string[] => getCountries()
/** The first region of a country code: "US" for "1". A country code can have more than one region. */
export const mainCountry = (code: string): string | undefined => {
  const region = data.country_calling_codes[code]?.[0]
  return isCountry(region) ? region : undefined
}

/** The words that also find a region in a list: its code and its short name, for example "GB UK". */
export function regionWords(locale?: Intl.LocalesArgument): (region: string) => string {
  const long = new Intl.DisplayNames(locale, { type: 'region' })
  const short = new Intl.DisplayNames(locale, { type: 'region', style: 'short' })
  return (region) => (short.of(region) === long.of(region) ? region : `${region} ${short.of(region)}`)
}

/** The region of a locale, or of the first locale of a list: "DE" for "de". */
export function localeCountry(locale?: Intl.LocalesArgument): string {
  const [first = new Intl.DateTimeFormat().resolvedOptions().locale] = [locale].flat()
  const region = new Intl.Locale(first).maximize().region
  return isCountry(region) ? region : 'US'
}

/** The number of a text, if the count of its digits is correct for its country. Else undefined (phone-field/value). */
export function parsePhone(text: string, country?: string): PhoneNumber | undefined {
  const number = parsePhoneNumberFromString(toLatin(text), { defaultCountry: country as CountryCode | undefined, extract: false })
  return number?.isPossible() && number.number.length <= E164_DIGITS + 1 ? number : undefined
}

/** The national number in the groups of its country, with no national prefix: "30 123456" (phone-field/format). */
export const nationalGroups = (number: PhoneNumber): string =>
  number.formatInternational().replace(`+${number.countryCallingCode}`, '').replace(/ ext\..*$/, '').trim()

export interface InternationalText {
  /** The region of the number. Undefined: a country code with no region, for example +800. */
  country?: string
  /** The digits after the country code, or the groups of a complete number. */
  national: string
}

/**
 * The country and the national number of a text that starts with a plus sign, or with the international prefix of the
 * country (00). Undefined: not such a text, or the country code is not complete (phone-field/international).
 */
export function readInternational(text: string, country: string): InternationalText | undefined {
  const latin = toLatin(text).replace(/^tel:/i, '')
  if (!/^[(\s]*(\+|0)/.test(latin)) return undefined
  const typed = new AsYouType(country as CountryCode)
  typed.input(latin)
  const code = typed.getCallingCode()
  if (!typed.isInternational() || code === undefined) return undefined
  const number = parsePhone(latin, country)
  // Some regions have the same country code. The digits can give the region. Else the selected country stays.
  const region = number?.country ?? typed.getCountry() ?? (callingCode(country) === code ? country : mainCountry(code))
  const national = number ? nationalGroups(number) : (typed.getNumberValue() ?? '').slice(code.length + 1)
  return { country: region, national }
}

/** A sample number of a country, in its groups: "23 123 4567". */
export function exampleNumber(country: string): string {
  const number = getExampleNumber(country as CountryCode, examples)
  return number ? nationalGroups(number) : ''
}

/** The minimum and the maximum count of digits after the country code (phone-field/error-text). */
export function digitCounts(country: string): { min: number; max: number } {
  const metadata = new Metadata()
  metadata.selectNumberingPlan(country as CountryCode)
  const lengths = metadata.numberingPlan?.possibleLengths() ?? [1]
  return { min: Math.min(...lengths), max: Math.min(Math.max(...lengths), E164_DIGITS - callingCode(country).length) }
}

/**
 * The text of an E.164 number for a reader: the national format in the country of the locale, and the international format
 * in the other countries. A text that is not a phone number comes back with no change.
 */
export function formatPhone(value: string, locale?: Intl.LocalesArgument): string {
  const number = parsePhone(value)
  if (!number) return value
  return number.country === localeCountry(locale) ? number.formatNational() : number.formatInternational()
}
