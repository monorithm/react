// The country list of the phone field (contract: ir/contracts/phone-field.json): the names, the sequence, and the search.
import type { ComboboxOption } from '../combobox'
import { fold, words } from '../combobox/combobox.match'
import { allCountries, callingCode, isCountry, mainCountry, toLatin } from './phone-field.number'

/** The countries as options, with the names and the sequence of the locale (phone-field/list). */
export function countryOptions(countries: readonly string[] | undefined, locale?: string): readonly ComboboxOption[] {
  const names = new Intl.DisplayNames(locale === undefined ? undefined : [locale], { type: 'region' })
  const sequence = new Intl.Collator(locale)
  return (countries?.filter(isCountry) ?? allCountries())
    .map((region) => ({ value: region, label: names.of(region) ?? region, detail: `+${callingCode(region)}` }))
    .sort((a, b) => sequence.compare(a.label, b.label))
}

/** The countries that match a query: the name, the start of the code, or the region code (phone-field/search). */
export function findCountries(options: readonly ComboboxOption[], query: string): readonly ComboboxOption[] {
  const latin = toLatin(query)
  const digits = /^\+?\s*(\d+)$/.exec(latin)?.[1]
  if (digits !== undefined) {
    // The full code comes first, and the main region of the code comes before the other regions: +1 gives US first.
    const rank = (option: ComboboxOption) => (option.detail !== `+${digits}` ? 2 : mainCountry(digits) === option.value ? 0 : 1)
    return options.filter((option) => option.detail?.startsWith(`+${digits}`)).sort((a, b) => rank(a) - rank(b))
  }
  const parts = words(latin)
  const region = latin.toUpperCase()
  const found = options.filter((option) => option.value === region || parts.every((word) => fold(option.label).includes(word)))
  return region.length === 2 ? found.sort((a, b) => Number(b.value === region) - Number(a.value === region)) : found
}
