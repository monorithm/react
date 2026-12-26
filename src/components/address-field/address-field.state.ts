// The state of the Address field (contract: ir/contracts/address-field.json): the value, the errors that show, the search
// for the address of a postal code, the values that each country keeps, and the reset of the form.
import { type FocusEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useAfterPress } from '@monorithm/react/hooks/use-after-press'
import { treeOf, useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { FOCUSABLE, nearestFocusable, useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { type ComboboxControlProps, useGroupFocus, useSame } from '../combobox/combobox.control'
import { hasSummary, useFormCheck, useResetting } from '../combobox/combobox.error'
import { localeCountry, parsePhone } from '../phone-field/phone-field.number'
import type { AddressFieldProps, AddressFieldValue } from './address-field'
import { type AddressFieldFormat, type AddressFieldTexts, hasLocation, isPersonal, listOf, partError, type PartErrors } from './address-field.format'

/** The name of the country. */
export const COUNTRY = 'country'
/** The part with the phone number. */
export const PHONE = 'phone'
/** The name of the location. The other names are the parts of the country. */
export const LOCATION = 'location'
/** The part that sets the areas and the suggestions (address-field/dependent). */
const REGION = 'region'

type Names = readonly string[]
const NONE: Names = []
const NO_TEXTS: AddressFieldTexts = {}

interface Errors {
  /** The country of these errors. The parts of a different country are new: they show no error. */
  country: string
  /** The parts that show their error. */
  shown: Names
  /** The form was sent with the error of these parts. */
  sent: Names
  /** The address shows its own summary of them. */
  alert: boolean
}
const noErrors = (country: string): Errors => ({ country, shown: NONE, sent: NONE, alert: false })

/** The search for the address of a postal code. A search is lost when it stops, when it fails, or when its answer is late. */
interface Search {
  text: string
  control: AbortController
  state: 'runs' | 'done' | 'lost'
  /** Writes the answer in the parts. It can wait for the end of a press. */
  write?: () => void
}
function stopSearch(search: Search | undefined) {
  if (search?.state !== 'runs') return
  search.state = 'lost'
  search.control.abort()
}

export interface AddressState extends Pick<Errors, 'shown' | 'sent'> {
  value: AddressFieldValue
  /** The format of the country. Undefined: the app has no format for the country of the value (address-field/country). */
  format: AddressFieldFormat | undefined
  /** The number of the resets. It is in the React key of each part: after a reset, a part has no old text and no old state. */
  round: number
  /** The React key of the phone field. A new field starts with the country of the address (address-field/phone). */
  phone: number
  /** The number of the different addresses that the app gave. A location request is for one address only. */
  source: number
  /** The part that the user edits now: from a change with the focus in it, until the focus goes out of it or the form sends. */
  edited: string | null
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
/** An app can change the texts a short time after a message, for example to capitals. It is the same address. */
const plain = (content: string): string => content.toLowerCase().replace(/\s+/g, '')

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
  // address-field/keep: each country keeps its values while the form is open. The personal values go to each country that has them.
  const kept = useRef<Record<string, Omit<AddressFieldValue, 'country'>>>({})
  const personal = useRef(NO_TEXTS)
  const forget = () => {
    kept.current = {}
    personal.current = NO_TEXTS
  }
  // The content of the last render, and the last one that the field told, with the changes of the app. asked: the app can change
  // this one in its own handler.
  const content = contentOf(value)
  const known = useRef({ shown: content, told: '', asked: false })
  const [source, setSource] = useState(0)
  useLayoutEffect(() => {
    latest.current = value
    const { shown, told, asked } = known.current
    const same = content === shown || asked || plain(content) === plain(told)
    known.current = { shown: content, told: same && content !== shown ? content : told, asked: false }
    if (same) return
    // address-field/keep: the app gave a different address, for example a saved one. The values of the old one do not come back.
    forget()
    complete.current = ready
    setSource((now) => now + 1)
  })

  // A phone number that is not complete. The field tells it before the value, thus the next message can use it.
  const [incomplete, setIncomplete] = useState(false)
  const partial = useRef(false)
  /** The names of the parts with an error, in the sequence of the country. open: the phone number is not complete. */
  const wrongOf = (address: AddressFieldValue, open = partial.current): Names => {
    const { values } = address
    const names = formatOf(address.country)
      ?.parts.filter((part) => (part.part === PHONE && open) || partError(part, values[part.part] ?? '', values, texts) !== undefined)
      .map((part) => part.part) ?? [COUNTRY]
    return spec?.required && !address.location && hasLocation(spec, address) ? [...names, LOCATION] : names
  }
  const wrong = wrongOf(value, incomplete)

  // address-field/error-timing: an error goes away when its part is correct, and no new error shows at a key.
  const [errors, setErrors] = useState(() => noErrors(country))
  const stays = (name: string) => wrong.includes(name)
  if (errors.country !== country) setErrors(noErrors(country))
  else if (!errors.shown.every(stays) || !errors.sent.every(stays)) setErrors({ ...errors, shown: errors.shown.filter(stays), sent: errors.sent.filter(stays) })

  const ready = wrong.length === 0
  const complete = useRef(ready)
  const tell = (next: AddressFieldValue, errorsOfNext = wrongOf(next)) => {
    latest.current = next
    complete.current = errorsOfNext.length === 0
    known.current = { ...known.current, told: contentOf(next), asked: true }
    setInner(next)
    onValueChange?.(next, { complete: complete.current })
  }
  // address-field/reset: each part goes back to its own first value and tells it. But the address has its own first value,
  // and it tells the app one time.
  const resetting = useResetting(root, form)
  const tellReady = () => {
    if (!resetting() && complete.current !== ready) tell(latest.current)
  }
  // The text of the phone field can change with no new value: a number that is not complete has no value. A number with a value
  // that is not complete is from the app, and the app gets no message about its own address.
  useEffect(() => {
    if (latest.current.values[PHONE]) complete.current = ready
    else tellReady()
  }, [incomplete])
  // After a message, the app can give a different location or a different format, for example for the new country. It can also
  // correct the text, for example to capitals.
  useEffect(() => {
    if (content === known.current.told) tellReady()
  }, [content, ready])

  const [phone, setPhone] = useState(0)
  const changeCountry = (next: string) => {
    const { country: before, values, location } = latest.current
    if (next === '' || next === before || resetting()) return
    kept.current[before] = { values, location }
    if (!values[PHONE] && !incomplete) setPhone((now) => now + 1)
    const old = kept.current[next]
    const only = (texts: AddressFieldTexts, keep: (name: string) => boolean) => Object.fromEntries(Object.entries(texts).filter(([name]) => keep(name)))
    personal.current = { ...personal.current, ...only(values, isPersonal) }
    const shows = (name: string) => formatOf(next)?.parts.some((part) => part.part === name) === true
    tell({ country: next, values: { ...old?.values, ...only(personal.current, shows) }, location: old?.location })
  }

  /**
   * The address with new texts (address-field/dependent): a new region removes the city, the parts that the city clears, and the
   * area of the old region. A text that came with the region stays.
   */
  const withTexts = ({ country: region, values, location }: AddressFieldValue, news: AddressFieldTexts, came: (name: string) => boolean): AddressFieldValue => {
    const gone = new Set<string>()
    const clear = (name: string) => {
      for (const other of formatOf(region)?.parts.find((part) => part.part === name)?.clears ?? []) {
        if (gone.has(other) || came(other)) continue
        gone.add(other)
        clear(other)
      }
    }
    Object.keys(news).forEach(clear)
    const next: Record<string, string> = Object.fromEntries(Object.entries({ ...values, ...news }).filter(([name]) => !gone.has(name)))
    // The error of a removed text goes away. But the form was sent with it, the part stays in the summary: it has no value now.
    const hides = (name: string) => gone.has(name) && Boolean(values[name])
    if ([...gone].some(hides)) setErrors((now) => ({ ...now, shown: now.shown.filter((name) => !hides(name) || now.sent.includes(name)) }))
    /** The areas of an address contain the area. An app can also load its areas later: then the list is empty. */
    const has = (area: string, of: AddressFieldTexts) => listOf(spec?.areas, of).some((item) => item.value === area)
    const old = location?.type === 'area' && (next[REGION] !== values[REGION] || (has(location.area, values) && !has(location.area, next)))
    return { country: region, values: next, location: old ? undefined : location }
  }

  // address-field/fill: the text of each part when the focus came into it, and the last search of each part.
  const entered = useRef<Record<string, string>>({})
  const searches = useRef<Record<string, Search>>({})
  const stopAll = () => {
    for (const search of Object.values(searches.current)) stopSearch(search)
  }
  useEffect(() => stopAll, [country, disabled])

  // The parts that changed in this task. A person changes one part in a task. Autofill changes more: its city is of its region.
  const together = useRef(new Set<string>())
  const [edited, setEdited] = useState<string | null>(null)
  const changePart = (name: string, text: string) => {
    const { country: region, values } = latest.current
    if (text === (values[name] ?? '') || resetting()) return
    // address-field/fill: an answer for the old text is late.
    stopSearch(searches.current[`${region} ${name}`])
    // A press on a suggestion, or autofill, can change a part that does not have the focus: this is its text before the change.
    if (inside.current === name) setEdited(name)
    if (!hasFocus(name)) entered.current[name] = values[name] ?? ''
    if (together.current.size === 0) setTimeout(() => together.current.clear())
    together.current.add(name)
    tell(withTexts(latest.current, { [name]: text }, (other) => together.current.has(other)))
  }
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
        run.write = () => {
          if (run.state !== 'runs') return
          run.state = 'done'
          const now = latest.current
          const found = answer ?? NO_TEXTS
          // The text that the user typed during the search stays.
          const typed = (other: string) => (now.values[other] ?? '') !== (values[other] ?? '')
          const news = Object.entries(found).filter(([other, text]) => !typed(other) && text !== (now.values[other] ?? ''))
          if (news.length > 0) live.current.tell(live.current.withTexts(now, Object.fromEntries(news), (other) => other in found || typed(other)))
        }
        // The errors of the found parts go away, and the parts below them move. During a press, the pressed button must not move.
        afterPress(run.write)
      },
      // The user types the values: a search that fails is not an error of the user.
      () => {
        if (run.state === 'runs') run.state = 'lost'
      },
    )
  }

  const cellOf = (name: string | null | undefined) => [...(root.current?.children ?? [])].find((cell) => cell.getAttribute('data-name') === name)
  const hasFocus = (name: string) => cellOf(name)?.contains(treeOf(root.current).activeElement) === true
  /** The part with the focus, also while the focus is in its list. The list is not in the address. */
  const inside = useRef<string | null>(null)
  const group = useGroupFocus(props)
  // address-field/focus-stays: the nearest part, or the country when the part is not in the new country.
  // In a disabled address, the two can be off: then the focus goes to the next control of the page.
  useKeptFocus(root, () => controlOf(cellOf(group.last.current)) ?? controlOf(cellOf(COUNTRY)) ?? (root.current && nearestFocusable(root.current)))

  /** address-field/error-timing: the error of one part, after its blur. */
  const examine = (name: string) => {
    // The press was on the label of the part, and the focus is in the part again.
    if (hasFocus(name)) return
    setEdited((now) => (now === name ? null : now))
    // address-field/reset: the press was on the reset button.
    if (resetting() || disabled || errors.shown.includes(name) || !wrongOf(latest.current).includes(name)) return
    setErrors((now) => ({ ...now, shown: [...now.shown, name] }))
  }
  // The functions of the last render, for the work that waits: the end of a press, and the answer of a search.
  const live = useRef({ tell, withTexts, examine })
  useLayoutEffect(() => {
    live.current = { tell, withTexts, examine }
  })
  const afterPress = useAfterPress()
  const focusOf = (name: string) => {
    const part = group.of(name)
    /** The focus moves in the part, for example from a text to its suggestions. */
    const within = ({ relatedTarget }: FocusEvent<HTMLElement>) => relatedTarget !== null && cellOf(name)?.contains(relatedTarget) === true
    return {
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (!within(event)) entered.current[name] = latest.current.values[name] ?? ''
        inside.current = name
        part.onFocus?.(event)
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        part.onBlur?.(event)
        if (within(event)) return
        // A part with a list tells its blur after the list is closed. The focus can already be in a different part.
        if (inside.current === name) inside.current = null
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
      setEdited(null)
      // address-field/fill: an answer that waits for the end of this press comes before the check.
      const waiting = Object.values(searches.current).filter((run) => run.state === 'runs' && run.write)
      if (waiting.length > 0) flushSync(() => waiting.forEach((run) => run.write?.()))
      const names = disabled ? NONE : wrongOf(latest.current)
      if (names.length === 0) return false
      // The summary moves the parts down, thus it shows before the focus moves.
      flushSync(() => setErrors({ country, shown: names, sent: names, alert: !hasSummary(owner) }))
      return controlOf(cellOf(names[0])) ?? null
    },
    form,
  )

  const [round, setRound] = useState(0)
  useFormReset(
    root,
    (setByApp) => {
      stopAll()
      searches.current = {}
      forget()
      const start = setByApp ? latest.current : addressOf(defaultValue ?? first)
      setFirst(start)
      setErrors(noErrors(start.country))
      setRound((now) => now + 1)
      // The phone field starts again with this number.
      const number = start.values[PHONE]
      const wrongNow = wrongOf(start, Boolean(number) && parsePhone(number ?? '', start.country) === undefined)
      if (contentOf(start) !== contentOf(latest.current) || complete.current !== (wrongNow.length === 0)) tell(start, wrongNow)
    },
    form,
    given && (() => given),
  )
  return {
    value,
    format: formatOf(country),
    // A disabled field shows no error (address-field/disabled).
    shown: disabled ? NONE : errors.shown,
    sent: disabled || !errors.alert ? NONE : errors.sent,
    round,
    phone,
    source,
    edited,
    changeCountry,
    changePart,
    changeLocation: (location) => {
      if (!resetting()) tell({ ...latest.current, location })
    },
    search,
    setIncomplete: (next) => {
      partial.current = next
      setIncomplete(next)
    },
    focusOf,
  }
}
