// The Phone field of the language (contract: ir/contracts/phone-field.json): a country button and an input for the national
// number, with one value in E.164. The country list is the list of the combobox, with the search input in the list.
// phone-field.number.ts parses and formats the number, and phone-field.countries.ts makes the list.
import { Combobox as Base } from '@base-ui/react/combobox'
import { Input } from '@base-ui/react/input'
import { type ClipboardEvent, type FocusEvent, type Ref, useEffect, useEffectEvent, useId, useMemo, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevron } from '@monorithm/react/icons'
import { ComboboxFrame, type ComboboxFieldProps } from '../combobox/combobox.field'
import { ComboboxOptions } from '../combobox/combobox.options'
import { axesOf, type ComboboxContainer, ComboboxPopup, ComboboxSearchBar, NO_AXES, useComboboxContainer } from '../combobox/combobox.popup'
import { useComboboxContent } from '../combobox/combobox.search'
import { type ComboboxMessages, comboboxMessages, type ComboboxOption } from '../combobox/combobox.types'
import { countryOptions, findCountries } from './phone-field.countries'
import { callingCode, digitCounts, exampleNumber, localeCountry, nationalGroups, parsePhone, readInternational } from './phone-field.number'
import { phoneFieldBox, phoneFieldCountry, phoneFieldInput, phoneFieldList, phoneFieldVars } from './phone-field.variants'

/** The texts of the phone field. The defaults are English: an app gives the texts in the language of the user. */
export interface PhoneFieldMessages extends ComboboxMessages {
  /** The name of the country button: the name of the country, and its code with the plus sign. */
  country: (name: string, code: string) => string
  /** The name of the country list. */
  countries: string
  /** The name and the placeholder of the search input of the country list. */
  search: string
  /** The help text, if the field has no help of its own. */
  example: (country: string, example: string) => string
  /** The error of a number with an incorrect count of digits. */
  incomplete: (details: { code: string; min: number; max: number; example: string }) => string
  /** The error of a number of a country that is not in the list. */
  otherCountry: string
}

export const phoneFieldMessages: PhoneFieldMessages = {
  ...comboboxMessages,
  count: (total) => (total === 0 ? 'No countries' : total === 1 ? '1 country' : `${total} countries`),
  empty: () => 'No country matches. Search by the name or by the code, for example 49.',
  country: (name, code) => `Country of the phone number: ${name}, ${code}. Change the country.`,
  countries: 'Countries',
  search: 'Search for a country or a code',
  example: (country, example) => `Example for ${country}: ${example}. You can type spaces, hyphens, and brackets.`,
  incomplete: ({ code, min, max, example }) =>
    `Enter ${min === max ? min : `${min} to ${max}`} digits after ${code}. For example, ${example}.`,
  otherCountry: 'This field does not accept a number of this country. Select a country in the list.',
}

export interface PhoneFieldProps extends ComboboxFieldProps {
  /** The number in E.164: "+4930123456". null for no number (phone-field/value). */
  value?: string | null
  defaultValue?: string | null
  /** Called at the change of the value. A number that is not complete gives null. */
  onValueChange?: (value: string | null) => void
  /** The region code of the country at the start: "DE". The default is the region of the locale (phone-field/default-country). */
  defaultCountry?: string
  /** Called when the country changes: a selection in the list, or a number with a plus sign. */
  onCountryChange?: (country: string) => void
  /** The region codes that the field accepts. The default is each region with a country code. */
  countries?: readonly string[]
  /** The locale of the country names and of the default country, for example "de-DE". The default is the locale of the platform. */
  locale?: string
  /** The text of the empty input. The default is a sample number of the country. */
  placeholder?: string
  /** The texts of the field and of the list. The defaults are English. */
  messages?: Partial<PhoneFieldMessages>
  /** The container of the country list. With no value: a full-screen search at a width of less than 768 px, else a popover. */
  container?: ComboboxContainer
  /** Called when the country list opens or closes. The moments open and close come first (phone-field/moment). */
  onOpenChange?: (open: boolean) => void
  /** Called when the focus leaves the box. */
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  ref?: Ref<HTMLInputElement>
}

interface Content {
  country: string
  text: string
}

const sameCountry = (a: ComboboxOption, b: ComboboxOption) => a?.value === b?.value
const countryName = (option: ComboboxOption) => option?.label ?? ''
/** The autofill of a country code gives "+49": the text of the code finds the first country that has it. */
const countryCode = (option: ComboboxOption) => option?.detail ?? ''

export function PhoneField(props: PhoneFieldProps) {
  const { value, defaultValue, onValueChange, defaultCountry, onCountryChange, countries, locale, disabled, name, form, onOpenChange } = props
  const messages = { ...phoneFieldMessages, ...props.messages }
  const emit = useMoment('phone-field')
  const labelId = useId()
  const container = useComboboxContainer(props.container)
  const screen = container === 'screen'
  const box = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const hidden = useRef<HTMLInputElement>(null)

  // The text of the regions is the key: an app can give a new array at each render.
  const regions = countries?.join(' ')
  const options = useMemo(() => countryOptions(regions?.split(' '), locale), [regions, locale])
  const accepted = (region: string | undefined): region is string => options.some((option) => option.value === region)

  /** The country and the text for a value of the app (phone-field/default-country). */
  const contentOf = (number: string | null | undefined, country: string): Content => {
    const parsed = number ? parsePhone(number) : undefined
    if (!parsed) return { country, text: number ?? '' }
    const region = parsed.country ?? country
    return accepted(region) ? { country: region, text: nationalGroups(parsed) } : { country, text: parsed.formatInternational() }
  }
  const [first] = useState(() => {
    const region = defaultCountry ?? localeCountry(locale)
    return contentOf(value ?? defaultValue, accepted(region) ? region : (options[0]?.value ?? region))
  })
  const [{ country, text }, setContent] = useState(first)

  /** The value of a content. A number of a country that is not in the list has no value (phone-field/international). */
  const valueOf = (content: Content): string | null => {
    const number = parsePhone(content.text, content.country)
    return number && (number.country === undefined || accepted(number.country)) ? number.number : null
  }
  const current = valueOf({ country, text })

  // A new value of the app replaces the text. The text of the user stays when it gives the same number.
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (value !== undefined && value !== current) setContent(contentOf(value, country))
  }

  const update = (next: Content) => {
    setContent(next)
    if (next.country !== country) onCountryChange?.(next.country)
    const number = valueOf(next)
    if (number !== current) onValueChange?.(number)
    // phone-field/error-timing: the error goes away when the number is complete. No new error shows here.
    if (number !== null || next.text.trim() === '') setChecked(false)
  }
  /** phone-field/international: a text with a plus sign selects its country, and the input keeps the national number. */
  const write = (typed: string) => {
    const read = readInternational(typed, country)
    update(read && accepted(read.country) ? { country: read.country, text: read.national } : { country, text: typed })
  }
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    const read = readInternational(pasted, country)
    // A full number replaces the text. A different text goes to the position of the caret, as usual.
    if (!read?.national) return
    event.preventDefault()
    write(pasted)
  }

  // phone-field/error-timing: the field examines the number when the focus leaves the box, and when the form sends.
  const [checked, setChecked] = useState(false)
  const example = exampleNumber(country)
  const code = `+${callingCode(country)}`
  const wrong = text.trim() !== '' && current === null
  const other = wrong && readInternational(text, country) !== undefined
  const ownError = checked && wrong ? (other ? messages.otherCountry : messages.incomplete({ code, ...digitCounts(country), example })) : undefined
  const error = disabled ? undefined : (props.error ?? ownError)
  const check = () => {
    if (disabled) return
    // phone-field/format: a complete number shows in the groups of its country.
    const number = current === null ? undefined : parsePhone(current)
    if (number) setContent({ country, text: nationalGroups(number) })
    setChecked(wrong)
  }

  // phone-field/moment: one moment error, in the frame in which the error shows.
  const hasError = Boolean(error)
  const wasError = useRef(hasError)
  const onError = useEffectEvent(() => emit('error'))
  useEffect(() => {
    if (hasError && !wasError.current) onError()
    wasError.current = hasError
  }, [hasError])

  const onReset = useEffectEvent(() => {
    setContent(first)
    setChecked(false)
    const number = valueOf(first)
    if (number !== current) onValueChange?.(number)
  })
  const onSubmit = useEffectEvent(check)
  useEffect(() => {
    const owner = hidden.current?.form
    if (!owner) return undefined
    const submit = () => onSubmit()
    const reset = () => onReset()
    owner.addEventListener('submit', submit, true)
    owner.addEventListener('reset', reset)
    return () => {
      owner.removeEventListener('submit', submit, true)
      owner.removeEventListener('reset', reset)
    }
  }, [])

  // The country list.
  const [open, setOpen] = useState(false)
  const [axes, setAxes] = useState(NO_AXES)
  const [query, setQuery] = useState('')
  const picked = useRef(false)
  const found = useMemo(() => (query.trim() === '' ? options : findCountries(options, query)), [options, query])
  const list = useComboboxContent({ options: found, query: '', open })
  const selected = options.find((option) => option.value === country) ?? null
  const toggle = (next: boolean) => {
    if (next === open) return
    if (next) {
      setAxes(axesOf(box.current))
      picked.current = false
    }
    setOpen(next)
    emit(next ? 'open' : 'close')
    onOpenChange?.(next)
  }

  const help = props.help === undefined && example !== '' ? messages.example(selected?.label ?? country, example) : props.help
  return (
    <Base.Root<ComboboxOption, false, ComboboxOption>
      items={list.options}
      filter={null}
      value={selected}
      isItemEqualToValue={sameCountry}
      itemToStringLabel={countryName}
      itemToStringValue={countryCode}
      autoComplete="tel-country-code"
      form={form}
      disabled={disabled}
      modal={screen}
      autoHighlight
      loopFocus={false}
      open={open}
      onOpenChange={toggle}
      // The query stays until the list is closed: thus its content does not change while it fades out.
      onOpenChangeComplete={(next) => {
        if (!next) setQuery('')
      }}
      inputValue={query}
      onInputValueChange={(next, details) => {
        if (details.reason === 'input-change') setQuery(next)
      }}
      onValueChange={(next) => {
        if (!next) return
        picked.current = true
        if (next.value === country) return
        emit('select')
        update({ country: next.value, text })
      }}
    >
      <ComboboxFrame {...props} mono="phone-field" vars={phoneFieldVars} labelId={labelId} help={help} error={error}>
        <div
          ref={box}
          data-part="box"
          data-disabled={disabled ? '' : undefined}
          data-invalid={hasError ? '' : undefined}
          onBlur={(event) => {
            // The focus stays in the field: it goes to the other part of the box, or to the country list.
            if (open || !event.currentTarget.contains(event.target) || event.currentTarget.contains(event.relatedTarget)) return
            check()
            props.onBlur?.(event)
          }}
          className={phoneFieldBox}
        >
          <Base.Trigger
            data-part="country"
            aria-label={messages.country(selected?.label ?? country, code)}
            aria-labelledby={undefined}
            className={phoneFieldCountry}
          >
            <bdi dir="ltr">{`${country} ${code}`}</bdi>
            <IconChevron />
          </Base.Trigger>
          <Input
            ref={(element: HTMLInputElement | null) => {
              inputRef.current = element
              if (typeof props.ref === 'function') props.ref(element)
              else if (props.ref) props.ref.current = element
            }}
            id={props.id}
            data-part="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            dir="ltr"
            placeholder={props.placeholder ?? example}
            aria-required={props.required || undefined}
            value={text}
            onValueChange={write}
            onPaste={onPaste}
            className={phoneFieldInput}
          />
        </div>
        <input ref={hidden} type="hidden" name={name} form={form} value={current ?? ''} disabled={disabled} />
      </ComboboxFrame>
      <ComboboxPopup
        axes={axes}
        container={container}
        label={messages.countries}
        mono="phone-field"
        width={phoneFieldList}
        inputRef={searchRef}
        // phone-field/select: after a selection, the user types the number.
        finalFocus={() => (picked.current ? inputRef.current : null)}
      >
        <ComboboxSearchBar
          inputRef={searchRef}
          label={messages.search}
          placeholder={messages.search}
          close={screen ? messages.close : undefined}
          onClose={() => toggle(false)}
        />
        <ComboboxOptions
          content={list}
          query={query}
          messages={messages}
          label={messages.countries}
          count={query.trim() === '' ? undefined : messages.count(list.options.length)}
          screen={screen}
          inputRef={searchRef}
        />
      </ComboboxPopup>
    </Base.Root>
  )
}
