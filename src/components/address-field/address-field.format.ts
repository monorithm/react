// The format of an address (contract: ir/contracts/address-field.json): the types that the app fills for each country, the
// check of the values, and the lines of an address. The package has no country and no address data of its own.
import { isInScriptOf, languageDirection } from '@monorithm/react/lib/language'
import { formatPhone } from '../phone-field'
import { localeCountry } from '../phone-field/phone-field.number'
import type { AutoComplete, InputMode } from '../text-field/text-field.types'
import type { AddressFieldValue } from './address-field'
import type { AddressFieldLocationSpec } from './address-field.location'

/** The values of an address: one text for each part. */
export type AddressFieldTexts = Readonly<Record<string, string>>

/** The part of the width of the form. With less than 480 px, each part has its own row (address-field/layout). */
export type AddressFieldWidth = 'full' | 'two-thirds' | 'half' | 'third'

/** One option of a part with a list, for example a state. */
export interface AddressFieldOption {
  value: string
  label: string
}

/** One part of the format of a country. */
export interface AddressFieldPart {
  /**
   * The key of the value. These keys have an autofill value and a keyboard: name, phone, address, line1, line2, line3, city,
   * region, postalCode, and instructions. Each other key is permitted, but not the keys of the field itself: country,
   * location, area, latitude, and longitude.
   */
  part: string
  /** The label of the country: "ZIP code" (address-field/labels). */
  label: string
  /** The form accepts the address with no value of this part. The label ends with the word optional. */
  optional?: boolean
  width?: AddressFieldWidth
  /** A list, for example the states. With no list, the part is a text. */
  options?: readonly AddressFieldOption[] | ((values: AddressFieldTexts) => readonly AddressFieldOption[])
  /** Texts that fill the part, for example the cities of the region. The part accepts each other text. */
  suggestions?: readonly string[] | ((values: AddressFieldTexts) => readonly string[])
  /**
   * The parts that lose their value when this part changes: the region removes the city (address-field/dependent). A part that
   * goes away also removes the parts in its own list.
   */
  clears?: readonly string[]
  /** The error of an empty part: "Type the city or the town." */
  missing?: string
  /**
   * The error of a value that is not correct, for example a postal code with an incorrect length. This value has no space at its
   * start and at its end, but the address has the text as the user typed it.
   */
  validate?: (value: string, values: AddressFieldTexts) => string | null | undefined
  /**
   * Finds the values of other parts from a correct value, for example the city of a postal code (address-field/fill). A part
   * that is not in the answer stays, and an empty text removes the value of its part.
   */
  fill?: (value: string, signal: AbortSignal) => Promise<AddressFieldTexts | null | undefined>
  help?: string
  placeholder?: string
  /** A text with more than one line. The default is true for the part address. */
  multiLine?: boolean
  autoComplete?: AutoComplete
  inputMode?: InputMode
}

/** The format of a country (address-field/formats). */
export interface AddressFieldFormat {
  /** The region code: "DE". */
  country: string
  /** The name of the country. The default comes from the locale. */
  name?: string
  /**
   * The language that people write the address in, if it is not the language of the page: "ja" (address-field/language). Each
   * value with a letter of its script then has this language and its direction, in its field and in addressFieldLines. The other
   * values keep the language of the page, for example a postal code, and the same address in Latin letters.
   */
  lang?: string
  /** One line of help below the country. */
  note?: string
  /** The parts in the sequence of the country. */
  parts: readonly AddressFieldPart[]
  /** The lines of the address, with the parts in braces: ["{name}", "{line1}", "{postalCode} {city}"] (address-field/lines). */
  lines: readonly string[]
}

/** One line of an address, with its language and its direction (address-field/language). */
export interface AddressFieldLine {
  text: string
  /** With no value, the line has the language of the page, for example the name of the country. */
  lang?: string
  /** "auto" keeps the sequence of a number in a right-to-left page. */
  dir: 'ltr' | 'rtl' | 'auto'
}

/** The autofill value and the keyboard of the usual parts (address-field/autofill). */
export const usualParts: Record<string, Pick<AddressFieldPart, 'autoComplete' | 'inputMode' | 'multiLine'>> = {
  name: { autoComplete: 'name' },
  address: { autoComplete: 'street-address', multiLine: true },
  line1: { autoComplete: 'address-line1' },
  line2: { autoComplete: 'address-line2' },
  line3: { autoComplete: 'address-line3' },
  city: { autoComplete: 'address-level2' },
  region: { autoComplete: 'address-level1' },
  postalCode: { autoComplete: 'postal-code' },
  phone: { autoComplete: 'tel-national' },
  instructions: { autoComplete: 'off' },
}
/** The autofill value of a part in the group of the address: "shipping postal-code" (address-field/autofill). */
export const autofillOf = (group: string | undefined, value: string | undefined): AutoComplete =>
  (group === 'off' ? group : !group || !value || value === 'off' ? value : `${group} ${value}`) as AutoComplete
/** The parts that a different country keeps (address-field/keep). */
const PERSONAL = ['name', 'phone', 'instructions']
export const isPersonal = (part: string): boolean => PERSONAL.includes(part)

/** A list that can come from the other values. */
export const listOf = <Item,>(list: readonly Item[] | ((values: AddressFieldTexts) => readonly Item[]) | undefined, values: AddressFieldTexts): readonly Item[] =>
  (typeof list === 'function' ? list(values) : list) ?? []

/** A location is possible: an area or a pin. With no pin, a region with no areas has no location (address-field/location). */
export const hasLocation = ({ areas, pin }: AddressFieldLocationSpec, { values, location }: AddressFieldValue): boolean =>
  pin !== false || location !== undefined || listOf(areas, values).length > 0

export interface PartErrors {
  /** The error of an empty text, and of an empty list. */
  missingText: string
  missingOption: string
}

/** The error of a part, or undefined (address-field/error-timing). */
export function partError(part: AddressFieldPart, text: string, values: AddressFieldTexts, errors: PartErrors): string | undefined {
  const value = text.trim()
  if (value === '') return part.optional ? undefined : (part.missing ?? (part.options ? errors.missingOption : errors.missingText))
  return part.validate?.(value, values) ?? undefined
}

/** The language of a text of the address, or undefined for the language of the page (address-field/language). */
export const languageOf = (lang: string | undefined, text: string): string | undefined => (lang !== undefined && isInScriptOf(lang, text) ? lang : undefined)

/** The name of a country in a language. */
export const countryName = (format: AddressFieldFormat, locale?: Intl.LocalesArgument): string =>
  format.name ?? new Intl.DisplayNames(locale, { type: 'region' }).of(format.country) ?? format.country

/** A part in braces, or round or square brackets that have a part. */
const PART = /([(\uff08[][^()\uff08\uff09[\]{}]*\{[^()\uff08\uff09[\]]*[)\uff09\]]|\{[^{}]*\})/
/** Signs that only divide two parts. A different sign belongs to its part, for example the postal mark of Japan. */
const DIVIDER = /^[\s,;/|\u00b7\u060c\u061b\u2010-\u2015\u2022\u3001\u30fb\uff0c\uff0f\uff1b\uff5c-]+$/
/**
 * The lines of an address in the format of its country (address-field/lines). An empty part leaves no sign. The name of the
 * country is the last line for a reader in a different country. Give the language and the direction of each line to its element:
 * `<p lang={line.lang}><bdi dir={line.dir}>{line.text}</bdi></p>`. A screen reader then uses the correct voice.
 */
export function addressFieldLines(format: AddressFieldFormat, values: AddressFieldTexts, locale?: Intl.LocalesArgument): readonly AddressFieldLine[] {
  const fill = (line: string): string => {
    let text = ''
    let signs = ''
    // A split gives the signs and the parts: each second piece is a part.
    for (const [index, piece] of line.split(PART).entries()) {
      if (index % 2 === 0) {
        signs = piece
        continue
      }
      const content = piece.slice(1, -1)
      const isPart = piece.startsWith('{')
      const inner = isPart ? (values[content]?.trim() ?? '') : fill(content)
      if (inner === '') continue
      const value = isPart ? inner : `${piece[0]}${inner}${piece.at(-1)}`
      // An empty part takes the signs before it. At the start of the line, it takes the signs after it.
      text += (text === '' ? signs.replace(DIVIDER, '').trimStart() : signs) + (content === 'phone' ? formatPhone(value, locale) : value)
    }
    return text === '' ? '' : text + signs
  }
  const lines = format.lines.map(fill).map((text) => ({ text, lang: languageOf(format.lang, text) }))
  if (format.country !== localeCountry(locale)) lines.push({ text: countryName(format, locale), lang: undefined })
  return lines.filter(({ text }) => text !== '').map((line) => ({ ...line, dir: languageDirection(line.lang) ?? 'auto' }))
}

/** The lines of an address as texts with no language, for example for a message (addressFieldLines). */
export const addressLines = (format: AddressFieldFormat, values: AddressFieldTexts, locale?: Intl.LocalesArgument): readonly string[] =>
  addressFieldLines(format, values, locale).map(({ text }) => text)
