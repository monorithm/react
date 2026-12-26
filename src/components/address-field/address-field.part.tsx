// One part of an address (contract: ir/contracts/address-field.json): a text field, a phone field, or a list, with its
// suggestions. The address gives the error of the part (address-field.state.ts). Thus each type of part shows its error at
// the same time (address-field/error-timing).
import { type FocusEvent, type Ref, useEffect, useMemo, useState } from 'react'
import { useHeldFocus } from '@monorithm/react/hooks/use-held-focus'
import { languageDirection } from '@monorithm/react/lib/language'
import { Combobox } from '../combobox'
import type { ComboboxControlProps } from '../combobox/combobox.control'
import { PhoneField, type PhoneFieldProps } from '../phone-field'
import { Select } from '../select'
import { TextField } from '../text-field'
import type { AddressFieldMessages } from './address-field'
import { type AddressFieldPart, autofillOf, languageOf, listOf, partError, usualParts } from './address-field.format'
import { type AddressState, PHONE } from './address-field.state'
import { addressSuggestion, addressSuggestions } from './address-field.variants'

/** A longer list is a combobox with a search. A shorter list is a select, with the list of the system on a phone. */
const SHORT_LIST = 12

export interface AddressChoiceProps extends Pick<ComboboxControlProps, 'onFocus' | 'onBlur'> {
  label: string
  options: readonly { value: string; label: string; keywords?: string }[]
  value: string
  onChange: (value: string) => void
  /** The language of the format, for the names of the options (address-field/language). */
  lang?: string
  help?: string
  error?: string
  optional?: boolean
  optionalLabel?: string
  required?: boolean
  placeholder?: string
  autoComplete?: string
  disabled?: boolean
  disabledReason?: string
  name?: string
  form?: string
  ref?: Ref<HTMLElement>
}

/** A list of the address: the countries, or the regions of a country. */
export function AddressChoice({ value, onChange, lang, onFocus, onBlur, ...field }: AddressChoiceProps) {
  // A saved value that the list does not have stays, and the list shows it. For such a value, a native select shows and sends
  // its first option.
  const has = value === '' || field.options.some((option) => option.value === value)
  const all = has ? field.options : [...field.options, { value, label: value }]
  const own = useMemo(() => (lang === undefined ? null : all.map((option) => ({ ...option, lang: languageOf(lang, option.label) }))), [field.options, has ? '' : value, lang])
  const options = own ?? all
  // address-field/focus-stays: the options can change while the list is open. The control stays until the focus goes out.
  const [inside, setInside] = useState(false)
  const [long, setLong] = useState(options.length > SHORT_LIST)
  if (!inside && long !== options.length > SHORT_LIST) setLong(!long)
  const List = long ? Combobox : Select
  return (
    <List
      {...field}
      options={options}
      value={value === '' ? null : value}
      onValueChange={(next) => onChange(next ?? '')}
      onFocus={(event: FocusEvent<HTMLElement>) => {
        setInside(true)
        onFocus?.(event)
      }}
      onBlur={(event: FocusEvent<HTMLElement>) => {
        setInside(false)
        onBlur?.(event)
      }}
    />
  )
}

/** The phone field. When it goes away, its text goes away too. */
function AddressPhone({ onIncompleteChange, ...props }: PhoneFieldProps & Required<Pick<PhoneFieldProps, 'onIncompleteChange'>>) {
  useEffect(() => () => onIncompleteChange(false), [])
  return <PhoneField {...props} onIncompleteChange={onIncompleteChange} />
}

interface PartProps {
  part: AddressFieldPart
  /** The language of the format. */
  lang?: string
  address: AddressState
  messages: AddressFieldMessages
  locale?: Intl.LocalesArgument
  /** The error of the app for this part. */
  error?: string
  /** The autofill group of the address. */
  group?: string
  disabled?: boolean
  name?: string
  form?: string
}

export function AddressPartField({ part, lang, address, messages, locale, error, group, disabled, name, form }: PartProps) {
  const { country, values } = address.value
  const id = part.part
  const value = values[id] ?? ''
  const usual = usualParts[id]
  // address-field/focus-stays: a suggestion with the focus stays while the address is disabled.
  const { held, follow } = useHeldFocus(disabled ?? false)
  const suggestions = disabled && !held ? [] : listOf(part.suggestions, values)
  const own = address.shown.includes(id) ? partError(part, value, values, messages) : undefined
  // address-field/error-timing: the user corrected the error of the part. No new error shows at a key, thus the error of the app
  // waits for the end of the edit.
  const [corrects, setCorrects] = useState(false)
  const waits = own === undefined && corrects && address.edited === id
  if (corrects !== (own !== undefined || waits)) setCorrects(!corrects)
  const focus = address.focusOf(id)
  const change = (text: string) => address.changePart(id, text)
  const shared = {
    label: part.label,
    help: part.help,
    placeholder: part.placeholder,
    error: own ?? (waits ? undefined : error),
    optional: part.optional,
    optionalLabel: messages.optional,
    required: !part.optional,
    autoComplete: autofillOf(group, part.autoComplete ?? usual?.autoComplete),
    disabled,
    name,
    form,
    ...focus,
  }
  if (id === PHONE) {
    return (
      <AddressPhone
        {...shared}
        key={address.phone}
        value={value === '' ? null : value}
        // address-field/phone: the country of the address is only the first country of the number.
        defaultCountry={country}
        locale={locale}
        messages={messages.phone}
        onValueChange={(next) => change(next ?? '')}
        onIncompleteChange={address.setIncomplete}
      />
    )
  }
  if (part.options) return <AddressChoice {...shared} options={listOf(part.options, values)} value={value} onChange={change} lang={lang} />
  // address-field/language: the field gives the language to its value only. The label, the help, and the error are of the page.
  const text = { ...shared, inputMode: part.inputMode ?? usual?.inputMode, lang: languageOf(lang, value), value, onValueChange: change }
  return (
    <>
      {(part.multiLine ?? usual?.multiLine) ? <TextField {...text} variant="multi-line" /> : <TextField {...text} />}
      {suggestions.length > 0 ? (
        // During a press, the focus stays in the text. Thus the part is not examined before it has the suggestion.
        <div
          role="group"
          aria-label={part.label}
          data-part="suggestions"
          onFocus={(event: FocusEvent<HTMLElement>) => {
            follow(event)
            focus.onFocus(event)
          }}
          onBlur={(event: FocusEvent<HTMLElement>) => {
            follow(event)
            focus.onBlur(event)
          }}
          onMouseDown={(event) => event.preventDefault()}
          className={addressSuggestions}
        >
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              lang={languageOf(lang, suggestion)}
              dir={languageDirection(languageOf(lang, suggestion))}
              aria-disabled={disabled || undefined}
              onClick={() => {
                if (disabled) return
                change(suggestion)
                address.search(id)
              }}
              className={addressSuggestion}
            >
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}
    </>
  )
}
