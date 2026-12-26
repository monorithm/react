// The types and the texts of the combobox (contract: ir/contracts/combobox.json). The multi-combobox and the other
// fields with a search list use them too.
import { tokens } from '@monorithm/react/tokens/values'

/** One option of the list. */
export interface ComboboxOption {
  /** The value that the form sends. */
  value: string
  /** The name of the option. The matched part of the name is bold (combobox/match-sign). */
  label: string
  /** The language of the name, if it is not the language of the page: "de" for "Deutsch" (combobox/language). */
  lang?: string
  /** The place of the option in its hierarchy, below the name: "Home > Garden" (combobox/path). */
  path?: string
  /** The cause that the option is not available, with a lock: "Approval needed" (combobox/locked). */
  locked?: string
  /** A short text at the end side of the option, for example a calling code. The query can match it. */
  detail?: string
  /** More words that the query can match. They do not show, for example a name in a different language. */
  keywords?: string
}

/** A set of options with a name: "Recent" (combobox/empty-query). */
export interface ComboboxGroup {
  label?: string
  options: readonly ComboboxOption[]
}

/** A search on a server. It gets the query and a signal that stops an old search (combobox/loading). */
export type ComboboxSearch = (query: string, signal: AbortSignal) => Promise<readonly ComboboxOption[]>

/** The texts of the list. The defaults are English: an app gives the texts in the language of the user. */
export interface ComboboxMessages {
  /** The number of results, above the options (combobox/count). */
  count: (total: number) => string
  /** No option matches: repeat the query and tell the user what to do (combobox/no-result). */
  empty: (query: string) => string
  /** The options are on a server, and the app gives no suggestions: tell the user to type (combobox/empty-query). */
  start: string
  /** The search is in operation (combobox/loading). */
  loading: string
  /** The options did not load (combobox/list-error). */
  error: string
  /** The button that tries again. Enter in the input does the same. */
  retry: string
  /** The name of the button that removes the text and the value. */
  clear: string
  /** The name of the button that opens the list. */
  open: string
  /** The name of the button that closes the full-screen search, and of the buttons that only a screen reader shows. */
  close: string
}

export const comboboxMessages: ComboboxMessages = {
  count: (total) => (total === 0 ? 'No results' : total === 1 ? '1 result' : `${total} results`),
  empty: (query) => `No option matches \u201c${query}\u201d. Use a shorter word, or a different word.`,
  start: 'Type to search.',
  loading: 'Searching',
  error: 'Cannot load the options.',
  retry: 'Try again',
  clear: 'Clear',
  open: 'Show the options',
  close: 'Close',
}

/** The wait after the last key, and the wait before the loading row shows, in milliseconds (combobox/loading). */
export const SEARCH_WAIT = tokens['duration.search-wait'].value.value
export const SEARCH_LOADING = tokens['duration.search-loading'].value.value
