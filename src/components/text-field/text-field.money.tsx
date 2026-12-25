// The money field (contract: text-field, the clauses text-field/money-*): a Text field of the type amount with a value in
// the minor unit of its currency. The locale sets the format of the text only.
import { type FocusEvent, useEffect, useRef, useState } from 'react'
import { TextField, type TextFieldSingleLineProps, type Validation } from './text-field'
import { formatMinor, parseMinor } from './text-field.amount'

type Shared = Omit<
  TextFieldSingleLineProps,
  'variant' | 'type' | 'currency' | 'value' | 'defaultValue' | 'onValueChange' | 'validate' | 'onSave' | 'prefix' | 'startIcon' | 'hint' | 'maxLength' | 'inputMode'
>

export interface MoneyFieldProps extends Shared {
  /** The ISO 4217 code of the currency of the price, for example "EUR" (text-field/amount). */
  currency: string
  /** The integer of the minor unit: 2550 for 25.50 EUR. null for no value (text-field/money-value). */
  value?: number | null
  defaultValue?: number | null
  /** Called at each change of the amount. An empty field, and a text that is not an amount, give null. */
  onValueChange?: (value: number | null) => void
  /** The check of the amount, at the same time as the check of a text field (text-field/error-timing). */
  validate?: (value: number | null) => Validation
  /** For a field that saves its own value: called at the blur and at Enter, with the amount. */
  onSave?: (value: number | null) => unknown
  /**
   * The error for a text that is not an amount. It gets a sample amount in the format of the locale. The default is
   * "Type an amount, for example 25.50." (text-field/money-error).
   */
  invalidText?: (sample: string) => string
}

/** A sample amount with each decimal digit of the currency: 25.50 EUR, 2550 JPY, 2.550 KWD. */
const SAMPLE = 2550

export function MoneyField(props: MoneyFieldProps) {
  const { currency, locale, value, defaultValue, onValueChange, validate, onSave, onBlur, name, placeholder, invalidText, ...field } = props
  const format = (minor: number | null | undefined) => (minor === null || minor === undefined ? '' : formatMinor(minor, currency, locale))
  const parse = (text: string) => parseMinor(text, currency, locale)

  const [first] = useState(value ?? defaultValue ?? null)
  const [text, setText] = useState(() => format(first))
  const amount = parse(text)

  // A new value of the app replaces the text. The text of the user stays when it gives the same amount.
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (value !== undefined && value !== amount) setText(format(value))
  }
  // text-field/money-currency: a change of the locale writes the same amount in the new format.
  const key = `${currency} ${locale ?? ''}`
  const [shown, setShown] = useState({ key, amount })
  if (shown.key !== key) {
    setShown({ key, amount: shown.amount })
    if (shown.amount !== null) setText(format(shown.amount))
  } else if (shown.amount !== amount) setShown({ key, amount })

  const update = (next: string) => {
    setText(next)
    const minor = parse(next)
    if (minor !== amount) onValueChange?.(minor)
  }

  // text-field/money-form: a reset of the form brings the first amount back.
  const hidden = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const owner = hidden.current?.form
    if (!owner) return undefined
    const reset = () => {
      setText(format(first))
      onValueChange?.(first)
    }
    owner.addEventListener('reset', reset)
    return () => owner.removeEventListener('reset', reset)
  })

  return (
    <>
      <TextField
        {...field}
        type="amount"
        currency={currency}
        locale={locale}
        value={text}
        onValueChange={update}
        validate={(typed) => {
          const minor = parse(typed)
          if (typed.trim() !== '' && minor === null) return invalidText?.(format(SAMPLE)) ?? `Type an amount, for example ${format(SAMPLE)}.`
          return validate?.(minor)
        }}
        onSave={onSave ? (typed) => onSave(parse(typed)) : undefined}
        onBlur={(event: FocusEvent<HTMLElement>) => {
          // text-field/money-format: the field writes the format of the locale only when the text is an amount.
          if (amount !== null) setText(format(amount))
          onBlur?.(event)
        }}
        placeholder={placeholder}
      />
      {/* text-field/money-form: the form sends the integer of the minor unit, not the text. */}
      <input ref={hidden} type="hidden" name={name} value={amount ?? ''} disabled={field.disabled || !name} />
    </>
  )
}
