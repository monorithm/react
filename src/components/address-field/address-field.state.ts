// The state of the Address field (contract: ir/contracts/address-field.json): the value, the errors that show, the search
// for the address of a postal code, the values that each country keeps, and the reset of the form.
import { type FocusEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'
import { useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { FOCUSABLE, useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { type ComboboxControlProps, useGroupFocus, useSame } from '../combobox/combobox.control'
import { hasSummary, useFormCheck } from '../combobox/combobox.error'
import { localeCountry } from '../phone-field/phone-field.number'
import type { AddressFieldProps, AddressFieldValue } from './address-field'
import { type AddressFieldFormat, type AddressFieldTexts, hasLocation, isPersonal, listOf, partError, type PartErrors } from './address-field.format'

/** The name of the country. */
export const COUNTRY = 'country'
/** The part with the phone number. */
export const PHONE = 'phone'
/** The name of the location. The other names are the parts of the country. */
export const LOCATION = 'location'

type Names = readonly string[]
const NONE: Names = []
const NO_TEXTS: AddressFieldTexts = {}

interface Errors {
  /** The parts that show their error. */
  shown: Names
  /** The parts in the summary: the form was sent with their error. */
  sent: Names
}
const NO_ERRORS: Errors = { shown: NONE, sent: NONE }

/** The search for the address of a postal code. A search is lost when it stops, when it fails, or when its answer is late. */
interface Search {
  text: string
  control: AbortController
  state: 'runs' | 'done' | 'lost'
}
function stopSearch(search: Search | undefined) {
  if (search?.state !== 'runs') return
  search.state = 'lost'
  search.control.abort()
}

export interface AddressState extends Errors {
  value: AddressFieldValue
  /** The format of the country. Undefined: the app has no format for the country of the value (address-field/country). */
  format: AddressFieldFormat | undefined
  /** The number of the resets. It is in the React key of each part: after a reset, a part has no old text and no old state. */
  round: number
  /** The React key of the phone field. A new field starts with the country of the address (address-field/phone). */
  phone: number
  changeCountry: (country: string) => void
  changePart: (name: string, text: string) => void
  changeLocation: (location: AddressFieldValue['location']) => void
  /** Finds the values of the other parts from the text of a part (address-field/fill). */
  search: (name: string) => void
  /** The phone field has a text that is not a complete number. */
  setIncomplete: (incomplete: boolean) => void
  /** The handlers of a part: they tell the focus of the address, and they examine the part at its blur. */
  focusOf: (name: string) => Required<Pick<ComboboxControlProps, 'onFocus' | 'onBlur'>>
}

/** The content of an address, to find a change. An empty text is the same as no text. */
const contentOf = ({ country, values, location }: AddressFieldValue): string =>
  JSON.stringify([country, Object.entries(values).filter(([, text]) => text !== '').sort(([a], [b]) => (a < b ? -1 : 1)), location ?? null])

/** The control of a part: the control of its label, or the first one that the Tab key can go to. */
function controlOf(cell: Element | undefined): HTMLElement | undefined {
  const labelled = cell?.querySelector('label')?.control
  return [labelled, ...(cell?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].find((item) => item && item.tabIndex >= 0 && !item.matches(':disabled')) ?? undefined
}

export function useAddress(props: AddressFieldProps, texts: PartErrors, root: RefObject<HTMLElement | null>): AddressState {
  const { formats, defaultValue, onValueChange, location: spec, locale, disabled = false, form } = props
  const formatOf = (country: string) => formats.find((format) => format.country === country)
  /**
   * The full value. With no country, it has the region of the locale, or the first format (address-field/country). A country
   * with no format stays: an address never gets a different country without the user.
   */
  const addressOf = ({ country, values = NO_TEXTS, location }: Partial<AddressFieldValue>): AddressFieldValue => {
    const region = localeCountry(locale)
    return { country: country || (formatOf(region) ?? formats[0])?.country || region, values, location }
  }

  const given = useSame(props.value)
  const [first, setFirst] = useState<Partial<AddressFieldValue>>(defaultValue ?? given ?? {})
  const [inner, setInner] = useState(first)
  const value = addressOf(given ?? inner)
  const { country } = value
  // The last value, also before the next render: one press can change two parts.
  const latest = useRef(value)
  useLayoutEffect(() => {
    latest.current = value
  })

  const [incomplete, setIncomplete] = useState(false)
  /** The names of the parts with an error, in the sequence of the country. A phone number that is not complete has no value. */
  const wrongOf = (address: AddressFieldValue, open = incomplete): Names => {
    const { values } = address
    const names = formatOf(address.country)
      ?.parts.filter((part) => (part.part === PHONE && open && !values[PHONE]) || partError(part, values[part.part] ?? '', values, texts) !== undefined)
      .map((part) => part.part) ?? [COUNTRY]
    return spec?.required && !address.location && hasLocation(spec, address) ? [...names, LOCATION] : names
  }
  const wrong = wrongOf(value)

  // address-field/error-timing: an error goes away when its part is correct, and no new error shows at a key.
  const [errors, setErrors] = useState(NO_ERRORS)
  const stays = (name: string) => wrong.includes(name)
  if (!errors.shown.every(stays) || !errors.sent.every(stays)) setErrors({ shown: errors.shown.filter(stays), sent: errors.sent.filter(stays) })

  const complete = useRef(wrong.length === 0)
  const tell = (next: AddressFieldValue, errorsOfNext = wrongOf(next)) => {
    latest.current = next
    complete.current = errorsOfNext.length === 0
    setInner(next)
    onValueChange?.(next, { complete: complete.current })
  }
  // address-field/reset: each part goes back to its own first value and tells it. But the address has its own first value,
  // and it tells the app one time.
  const resetting = useRef(false)
  // The text of the phone field can change with no new value: a number that is not complete has no value.
  useEffect(() => {
    if (!resetting.current && complete.current !== (wrong.length === 0)) tell(latest.current)
  }, [incomplete])

  const [phone, setPhone] = useState(0)
  // address-field/keep: each country keeps its values while the form is open. The personal values go to each country that has them.
  const kept = useRef<Record<string, Omit<AddressFieldValue, 'country'>>>({})
  const personal = useRef(NO_TEXTS)

  const changeCountry = (next: string) => {
    const { country: before, values, location } = latest.current
    if (next === '' || next === before || resetting.current) return
    kept.current[before] = { values, location }
    setErrors(NO_ERRORS)
    if (!values[PHONE] && !incomplete) setPhone((now) => now + 1)
    const old = kept.current[next]
    const only = (texts: AddressFieldTexts, keep: (name: string) => boolean) => Object.fromEntries(Object.entries(texts).filter(([name]) => keep(name)))
    personal.current = { ...personal.current, ...only(values, isPersonal) }
    const shows = (name: string) => formatOf(next)?.parts.some((part) => part.part === name) === true
    tell({ country: next, values: { ...old?.values, ...only(personal.current, shows) }, location: old?.location })
  }

  const changePart = (name: string, text: string) => {
    const { country: region, values, location } = latest.current
    if (text === (values[name] ?? '') || resetting.current) return
    // address-field/dependent: a new region removes the city, and an area of the old region.
    const clears = formatOf(region)?.parts.find((part) => part.part === name)?.clears ?? []
    const next: Record<string, string> = { ...values, [name]: text }
    for (const other of clears) delete next[other]
    // The error of a removed text goes away. In the summary, the part stays: it has no value now.
    const gone = clears.filter((other) => values[other])
    if (gone.length > 0) setErrors((now) => ({ ...now, shown: now.shown.filter((other) => !gone.includes(other) || now.sent.includes(other)) }))
    /** The areas of an address contain the area. An app can also load its areas later: then the list is empty. */
    const has = (area: string, of: AddressFieldTexts) => listOf(spec?.areas, of).some((item) => item.value === area)
    const old = location?.type === 'area' && (clears.length > 0 || (has(location.area, values) && !has(location.area, next)))
    tell({ country: region, values: next, location: old ? undefined : location })
  }

  // address-field/fill: the text of each part when the focus came into it, and the last search of each part.
  const entered = useRef<Record<string, string>>({})
  const searches = useRef<Record<string, Search>>({})
  const stopAll = () => {
    for (const search of Object.values(searches.current)) stopSearch(search)
  }
  useEffect(() => stopAll, [country, disabled])
  const search = (name: string) => {
    const { country: region, values } = latest.current
    const part = formatOf(region)?.parts.find((item) => item.part === name)
    const text = (values[name] ?? '').trim()
    if (!part?.fill || disabled || text === '' || partError(part, text, values, texts) !== undefined) return
    // A text that the user did not change starts no search: the other parts can have the values of the user. A search that
    // was lost starts again.
    const key = `${region} ${name}`
    const before = searches.current[key]
    if (text === entered.current[name]?.trim() && !(before?.state === 'lost' && before.text === text)) return
    entered.current[name] = text
    stopSearch(before)
    const run: Search = { text, control: new AbortController(), state: 'runs' }
    searches.current[key] = run
    const { fill } = part
    new Promise<AddressFieldTexts | null | undefined>((resolve) => resolve(fill(text, run.control.signal))).then(
      (answer) => {
        if (run.state !== 'runs') return
        const now = latest.current
        const same = (other: string) => (now.values[other] ?? '') === (values[other] ?? '')
        run.state = same(name) ? 'done' : 'lost'
        if (run.state === 'lost') return
        // The text that the user typed during the search stays.
        const found = Object.entries(answer ?? NO_TEXTS).filter(([other, news]) => same(other) && news !== (now.values[other] ?? ''))
        if (found.length > 0) live.current.tell({ ...now, values: { ...now.values, ...Object.fromEntries(found) } })
      },
      // The user types the values: a search that fails is not an error of the user.
      () => {
        if (run.state === 'runs') run.state = 'lost'
      },
    )
  }

  const cellOf = (name: string | null | undefined) => [...(root.current?.children ?? [])].find((cell) => cell.getAttribute('data-name') === name)
  const group = useGroupFocus(props)
  // address-field/focus-stays: the nearest part, or the country when the part is not in the new country.
  useKeptFocus(root, () => controlOf(cellOf(group.last.current)) ?? controlOf(cellOf(COUNTRY)))

  /** address-field/error-timing: the error of one part, after its blur. */
  const examine = (name: string) => {
    if (disabled || errors.shown.includes(name) || !wrongOf(latest.current).includes(name)) return
    // The press was on the label of the part, and the focus is in the part again.
    if (cellOf(name)?.contains(document.activeElement)) return
    setErrors((now) => ({ ...now, shown: [...now.shown, name] }))
  }
  // The functions of the last render, for the work that waits: the end of a press, and the answer of a search.
  const live = useRef({ tell, examine })
  useLayoutEffect(() => {
    live.current = { tell, examine }
  })
  const afterPress = useAfterPress()
  const focusOf = (name: string) => {
    const part = group.of(name)
    /** The focus moves in the part, for example from a text to its suggestions. */
    const within = ({ relatedTarget }: FocusEvent<HTMLElement>) => relatedTarget !== null && cellOf(name)?.contains(relatedTarget) === true
    return {
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (!within(event)) entered.current[name] = latest.current.values[name] ?? ''
        part.onFocus?.(event)
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        part.onBlur?.(event)
        if (within(event)) return
        search(name)
        afterPress(() => live.current.examine(name))
      },
    }
  }

  // address-field/summary: all the parts show their error, and the focus goes to the first one. The Form of the language
  // has its own summary, and it takes the focus.
  useFormCheck(
    root,
    (owner) => {
      const names = disabled ? NONE : wrongOf(latest.current)
      if (names.length === 0) return false
      // The summary moves the parts down, thus it shows before the focus moves.
      flushSync(() => setErrors({ shown: names, sent: hasSummary(owner) ? NONE : names }))
      return controlOf(cellOf(names[0])) ?? null
    },
    form,
  )

  const [round, setRound] = useState(0)
  useFormReset(
    root,
    (setByApp) => {
      stopAll()
      kept.current = {}
      personal.current = NO_TEXTS
      const start = setByApp ? latest.current : addressOf(defaultValue ?? first)
      setFirst(start)
      setErrors(NO_ERRORS)
      setRound((now) => now + 1)
      // The phone field is empty again, thus a number that was not complete is no error now.
      const wrongNow = wrongOf(start, false)
      if (contentOf(start) !== contentOf(latest.current) || complete.current !== (wrongNow.length === 0)) tell(start, wrongNow)
    },
    form,
    given && (() => given),
  )
  useEffect(() => {
    const start = (event: Event) => {
      const element = root.current
      if (event.target !== (form === undefined ? element?.closest('form') : document.getElementById(form))) return
      resetting.current = true
      // Each part resets in a task that starts at this event. The second timeout is after all of them.
      setTimeout(() =>
        setTimeout(() => {
          resetting.current = false
        }),
      )
    }
    document.addEventListener('reset', start, true)
    return () => document.removeEventListener('reset', start, true)
  }, [root, form])

  return {
    value,
    format: formatOf(country),
    // A disabled field shows no error (address-field/disabled).
    ...(disabled ? NO_ERRORS : errors),
    round,
    phone,
    changeCountry,
    changePart,
    changeLocation: (location) => {
      if (!resetting.current) tell({ ...latest.current, location })
    },
    search,
    setIncomplete,
    focusOf,
  }
}
