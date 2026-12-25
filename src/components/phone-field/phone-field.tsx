// The Phone field of the language (contract: ir/contracts/phone-field.json): a country button and an input for the national
// number, with one value in E.164. The country list is the list of the combobox, with the search input in the list.
// phone-field.number.ts parses and formats the number, and phone-field.countries.ts makes the list.
import { Combobox as Base } from '@base-ui/react/combobox'
import { Input } from '@base-ui/react/input'
import { type ClipboardEvent, useEffect, useEffectEvent, useId, useMemo, useRef, useState } from 'react'
import { useControlRef } from '@monorithm/react/hooks/use-control-ref'
import { useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevron } from '@monorithm/react/icons'
import { dataOf, holdEnter, useFieldFocus, useOpenList } from '../combobox/combobox.control'
import { useTextError } from '../combobox/combobox.error'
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
  /** The first number. A reset of the form brings it back, with its country (phone-field/reset). */
  defaultValue?: string | null
  /** Called at the change of the value. A number that is not complete gives null. A reset has no moment. */
  onValueChange?: (value: string | null) => void
  /** The region code of the country at the start: "DE". The default is the region of the locale (phone-field/default-country). */
  defaultCountry?: string
  /** Called when the country changes: a selection in the list, or a number of a different country. */
  onCountryChange?: (country: string) => void
  /**
   * Called when the input gets a text that is not a complete number, and when it has no such text again. Thus the app knows the
   * difference between this and an empty field: the value of the two is null (phone-field/incomplete).
   */
  onIncompleteChange?: (incomplete: boolean) => void
  /** The region codes that the field accepts. The default is each region with a country code. */
  countries?: readonly string[]
  /** The locale of the country names and of the default country, for example "de-DE". The default is the locale of the platform. */
  locale?: Intl.LocalesArgument
  /** The text of the empty input. The default is a sample number of the country. */
  placeholder?: string
  /** The autofill value of the input. The default is "tel-national": the country has its own autofill. "off" stops the two. */
  autoComplete?: string
  /** The texts of the field and of the list. The defaults are English. */
  messages?: Partial<PhoneFieldMessages>
  /** The container of the country list. With no value: a full-screen search at a width of less than 768 px, else a popover. */
  container?: ComboboxContainer
  /** Called when the country list opens or closes. The moments open and close come first (phone-field/moment). */
  onOpenChange?: (open: boolean) => void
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
  const { autoComplete = 'tel-national' } = props
  const messages = { ...phoneFieldMessages, ...props.messages }
  const emit = useMoment('phone-field')
  const labelId = useId()
  const container = useComboboxContainer(props.container)
  const screen = container === 'screen'
  const box = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLElement>(null)
  const setInput = useControlRef(inputRef, props.ref)
  const searchRef = useRef<HTMLInputElement>(null)
  // phone-field/error-timing: the field examines the number when the focus goes out of the field, also out of its list.
  const focus = useFieldFocus({
    onFocus: props.onFocus,
    onBlur: (event) => {
      settle()
      props.onBlur?.(event)
    },
    disabled,
    control: inputRef,
  })

  // The text of the regions is the key: an app can give a new array at each render.
  const regions = countries?.join(' ')
  const language = locale === undefined ? undefined : String(locale)
  const options = useMemo(() => countryOptions(regions?.split(' '), locale), [regions, language])
  const accepted = (region: string | undefined): region is string => options.some((option) => option.value === region)

  /** The country and the text for a value of the app (phone-field/default-country). */
  const contentOf = (number: string | null | undefined, country: string): Content => {
    const parsed = number ? parsePhone(number) : undefined
    if (!parsed) return { country, text: number ?? '' }
    const region = parsed.country ?? country
    return accepted(region) ? { country: region, text: nationalGroups(parsed) } : { country, text: parsed.formatInternational() }
  }
  const [first, setFirst] = useState(() => {
    const region = defaultCountry ?? localeCountry(locale)
    return { value, country: accepted(region) ? region : (options[0]?.value ?? region) }
  })
  // null is a value of the app: a field with no number.
  const [{ country, text }, setContent] = useState(() => contentOf(value === undefined ? defaultValue : value, first.country))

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
    if (number !== null || next.text.trim() === '') textError.clear()
  }
  /** phone-field/international: a text with a plus sign selects its country, and the input keeps the national number. */
  const write = (typed: string) => {
    const read = readInternational(typed, country)
    update(read && accepted(read.country) ? { country: read.country, text: read.national } : { country, text: typed })
  }
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return
    const pasted = event.clipboardData.getData('text')
    const read = readInternational(pasted, country)
    // A full number replaces the text. A different text goes to the position of the caret, as usual.
    if (!read?.national) return
    event.preventDefault()
    write(pasted)
  }

  // phone-field/error-timing: the field examines the number when the focus leaves the box, and when the form sends.
  const wrong = !disabled && text.trim() !== '' && current === null
  const textError = useTextError({ root: focus.root, input: inputRef, wrong, form })
  const example = exampleNumber(country)
  const code = `+${callingCode(country)}`
  // A number with the correct count of digits has no value only if its country is not in the list.
  const other = parsePhone(text, country) !== undefined || readInternational(text, country) !== undefined
  const ownError = other ? messages.otherCountry : messages.incomplete({ code, ...digitCounts(country), example })
  // The error of the app is about the number that it got. It is not about a text that is not a complete number.
  const error = disabled ? undefined : textError.shown ? ownError : wrong ? undefined : props.error
  /** The user moved away from the field. */
  const settle = () => {
    // phone-field/format: a complete number shows in the groups of its country, with its country on the button.
    const number = disabled || current === null ? undefined : parsePhone(current)
    if (number) update({ country: accepted(number.country) ? number.country : country, text: nationalGroups(number) })
    else textError.examine()
  }
  // phone-field/incomplete
  const told = useRef(false)
  const onIncomplete = useEffectEvent(() => props.onIncompleteChange?.(wrong))
  useEffect(() => {
    if (told.current === wrong) return
    told.current = wrong
    onIncomplete()
  }, [wrong])

  // phone-field/reset: the first country and the first number come back. A number that the app gives in its own handler of
  // the reset stays.
  useFormReset(
    focus.root,
    (setByApp) => {
      if (setByApp) setFirst({ ...first, value })
      else update(contentOf(defaultValue === undefined ? first.value : defaultValue, first.country))
      textError.clear()
      setQuery('')
    },
    form,
    value === undefined ? undefined : () => value,
  )

  // The country list.
  const [axes, setAxes] = useState(NO_AXES)
  const [query, setQuery] = useState('')
  const picked = useRef(false)
  const [open, toggle] = useOpenList(disabled, (next) => {
    if (next) {
      setAxes(axesOf(box.current, inputRef.current))
      picked.current = false
    }
    emit(next ? 'open' : 'close')
    onOpenChange?.(next)
  })
  const found = useMemo(() => (query.trim() === '' ? options : findCountries(options, query)), [options, query])
  const list = useComboboxContent({ options: found, query: '', open })
  const selected = options.find((option) => option.value === country) ?? null

  const help = props.help === undefined && example !== '' ? messages.example(selected?.label ?? country, example) : props.help
  return (
    <Base.Root<ComboboxOption, false, ComboboxOption>
      items={list.options}
      filter={null}
      value={selected}
      isItemEqualToValue={sameCountry}
      itemToStringLabel={countryName}
      itemToStringValue={countryCode}
      autoComplete={autoComplete === 'tel-national' ? 'tel-country-code' : 'off'}
      form={form}
      disabled={focus.off}
      readOnly={focus.held}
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
      <ComboboxFrame {...props} mono="phone-field" vars={phoneFieldVars} labelId={labelId} focus={focus} help={help} error={error}>
        <div
          ref={box}
          data-part="box"
          data-disabled={disabled ? '' : undefined}
          data-invalid={error ? '' : undefined}
          className={phoneFieldBox}
        >
          <Base.Trigger
            data-part="country"
            aria-disabled={focus.held || undefined}
            aria-label={messages.country(selected?.label ?? country, code)}
            aria-labelledby={undefined}
            className={phoneFieldCountry}
          >
            <bdi dir="ltr">{`${country} ${code}`}</bdi>
            <IconChevron />
          </Base.Trigger>
          <Input
            {...dataOf(props)}
            ref={setInput}
            id={props.id}
            data-part="input"
            type="tel"
            inputMode="tel"
            autoComplete={autoComplete}
            dir="ltr"
            placeholder={props.placeholder ?? example}
            readOnly={focus.held}
            aria-disabled={focus.held || undefined}
            aria-describedby={props['aria-describedby']}
            aria-required={props.required || undefined}
            value={text}
            onValueChange={write}
            onPaste={onPaste}
            className={phoneFieldInput}
          />
        </div>
        {name ? <input type="hidden" name={name} form={form} value={current ?? ''} disabled={disabled} /> : null}
      </ComboboxFrame>
      <ComboboxPopup
        focus={focus}
        outside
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
          onKeyDown={(event) => holdEnter(event, open, list)}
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
