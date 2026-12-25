// The country list of the phone field (contract: ir/contracts/phone-field.json): the names, the sequence, and the search.
import type { ComboboxOption } from '../combobox'
import { matchOptions } from '../combobox/combobox.match'
import { allCountries, callingCode, isCountry, mainCountry, regionWords, toLatin } from './phone-field.number'

/** The countries as options, with the names and the sequence of the locale (phone-field/list). */
export function countryOptions(countries: readonly string[] | undefined, locale?: Intl.LocalesArgument): readonly ComboboxOption[] {
  const names = new Intl.DisplayNames(locale, { type: 'region' })
  const wordsOf = regionWords(locale)
  const sequence = new Intl.Collator(locale)
  return (countries?.filter(isCountry) ?? allCountries())
    .map((region) => ({ value: region, label: names.of(region) ?? region, detail: `+${callingCode(region)}`, keywords: wordsOf(region) }))
    .sort((a, b) => sequence.compare(a.label, b.label))
}

/** The countries that match a query: the name, the start of the code, the region code, or the short name (phone-field/search). */
export function findCountries(options: readonly ComboboxOption[], query: string): readonly ComboboxOption[] {
  const digits = /^\+?\s*(\d+)$/.exec(toLatin(query))?.[1]
  if (digits !== undefined) {
    // The full code comes first, and the main region of the code comes before the other regions: +1 gives US first.
    const rank = (option: ComboboxOption) => (option.detail !== `+${digits}` ? 2 : mainCountry(digits) === option.value ? 0 : 1)
    return options.filter((option) => option.detail?.startsWith(`+${digits}`)).sort((a, b) => rank(a) - rank(b))
  }
  return matchOptions(options, query)
}
