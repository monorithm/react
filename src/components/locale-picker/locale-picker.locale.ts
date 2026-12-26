// The languages, the regions, and the formats of the locale picker (contract: ir/contracts/locale-picker.json). All the
// names and the formats come from Intl. A language has no region here: the region is a different choice.
import type { ComboboxOption } from '../combobox/combobox.types'
import { fold, words } from '@monorithm/react/lib/match'
import { placeOf } from '../combobox/combobox.match'
import { dateFormats } from '../date-picker/date-picker.locale'
import type { SelectOption } from '../select'

/** A language of the app. The name is necessary only when the browser does not know the own name of the language. */
export interface LocalePickerLanguage {
  /** The code with no region, and with the script if it is necessary: "de", "zh-Hans". */
  value: string
  /** The own name: "Akan". */
  name?: string
}

/** The two parts of a locale tag. */
export interface LocalePickerChoice {
  language: string
  region: string
}

/**
 * The locale of a tag. Intl refuses some tags of a system and of an app: "en-US@posix", "en_US.UTF-8". The part before the
 * first different sign is the locale. Undefined: the text is not a locale.
 */
function localeOf(tag: string): Intl.Locale | undefined {
  try {
    return new Intl.Locale(tag.replaceAll('_', '-').replace(/[^a-z\d-].*$/i, ''))
  } catch {
    return undefined
  }
}
const region = (tag: string): string | undefined => localeOf(tag)?.maximize().region
/** The language and the script of a tag: "zh-Hant" for "zh-TW". Two tags with the same text have the same language. */
export const written = (tag: string): string => {
  const { language, script } = localeOf(tag)?.maximize() ?? { language: tag, script: '' }
  return `${language}-${script}`
}

/** The tag of the two choices: "en-DE" (locale-picker/value). */
export const localeTag = ({ language, region: of }: LocalePickerChoice): string => `${language}-${of}`
/**
 * The two choices of a tag. A tag with no region gives the usual region of its language: some languages have none. Undefined:
 * the text is not a tag.
 */
export function readTag(tag: string): Partial<LocalePickerChoice> | undefined {
  const locale = localeOf(tag)
  if (!locale) return undefined
  const { language, script, region: of } = locale
  return { language: script ? `${language}-${script}` : language, region: of ?? region(tag) }
}

/** The first language of the system that the app has, and the first region that the app has (locale-picker/system). */
export function systemChoice(system: readonly string[], languages: readonly LocalePickerLanguage[], regions: readonly string[]): Partial<LocalePickerChoice> {
  const found = system.map((tag) => languages.find(({ value }) => written(value) === written(tag))?.value)
  return { language: found.find(Boolean), region: system.map(region).find((of) => of !== undefined && regions.includes(of)) }
}

/** The name of a language in a language. Undefined: the browser does not know it. */
function languageName(code: string, locale?: Intl.LocalesArgument): string | undefined {
  const names = new Intl.DisplayNames(locale, { type: 'language', fallback: 'none' })
  const name = names.of(code)
  return name && name.charAt(0).toLocaleUpperCase(names.resolvedOptions().locale) + name.slice(1)
}

/** The languages as options. The language of the system comes first (locale-picker/own-name, locale-picker/sequence). */
export function languageOptions(languages: readonly LocalePickerLanguage[], system: string | undefined, note: string, locale?: Intl.LocalesArgument): readonly ComboboxOption[] {
  const all = languages.map(({ value, name }) => {
    const own = name ?? languageName(value, value) ?? value
    return { value, label: own, lang: value, path: languageName(value, locale) ?? own, detail: value === system ? note : value }
  })
  return [...all.filter(({ value }) => value === system), ...all.filter(({ value }) => value !== system)]
}

/** The languages that match a query: the own name, the name in the current language, or the start of the code (locale-picker/search). */
export function findLanguages(options: readonly ComboboxOption[], query: string): readonly ComboboxOption[] {
  const parts = words(query)
  const code = query.trim().toLowerCase()
  const byCode = (option: ComboboxOption) => option.value.toLowerCase().startsWith(code)
  const place = (option: ComboboxOption) => (byCode(option) ? -1 : Math.min(placeOf(option.label, parts), placeOf(option.path ?? '', parts)))
  return options
    .filter((option) => byCode(option) || parts.every((word) => fold(`${option.label} ${option.path}`).includes(word)))
    .sort((a, b) => place(a) - place(b))
}

/** The regions as options, with the names and the sequence of the current language. */
export function regionOptions(regions: readonly string[], locale?: Intl.LocalesArgument): readonly SelectOption[] {
  const names = new Intl.DisplayNames(locale, { type: 'region' })
  const sequence = new Intl.Collator(locale)
  return regions.map((value) => ({ value, label: names.of(value) ?? value })).sort((a, b) => sequence.compare(a.label, b.label))
}

/** The samples of the preview: 15 November 2026 at 18:30, 1234567.5, and 1234.50 in the currency (locale-picker/preview). */
const SAMPLE_DATE = new Date(Date.UTC(2026, 10, 15, 18, 30))
const SAMPLE_NUMBER = 1234567.5
const SAMPLE_AMOUNT = 1234.5

export interface LocaleSamples {
  date: string
  time: string
  number: string
  amount?: string
  week: string
}

export function localeSamples(tag: string, currency?: string): LocaleSamples {
  return {
    date: new Intl.DateTimeFormat(tag, { dateStyle: 'long', timeZone: 'UTC' }).format(SAMPLE_DATE),
    time: new Intl.DateTimeFormat(tag, { timeStyle: 'short', timeZone: 'UTC' }).format(SAMPLE_DATE),
    number: new Intl.NumberFormat(tag).format(SAMPLE_NUMBER),
    amount: currency && new Intl.NumberFormat(tag, { style: 'currency', currency }).format(SAMPLE_AMOUNT),
    week: dateFormats(tag).weekdays[0]?.long ?? '',
  }
}
