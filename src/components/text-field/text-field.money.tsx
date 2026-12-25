// The money field (contract: text-field, the clauses text-field/money-*): a Text field of the type amount with a value in
// the minor unit of its currency. The amount is the only truth: the field parses a text only when the user types, and in
// all other cases the text is the format of the amount.
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { TextFieldBase, type TextFieldSingleLineProps, type TextFieldValidation } from './text-field'
import { formatMinor, parseMinor } from './text-field.amount'

type Shared = Omit<
  TextFieldSingleLineProps,
  'variant' | 'type' | 'currency' | 'value' | 'defaultValue' | 'onValueChange' | 'validate' | 'onSave' | 'prefix' | 'startIcon' | 'hint' | 'maxLength' | 'inputMode'
>

export interface MoneyFieldProps extends Shared {
  /**
   * The ISO 4217 code of the currency of the price, for example "EUR" (text-field/amount). A change of the currency keeps
   * the integer: 2550 is 25.50 EUR and 2,550 JPY. If the amount must change too, give a new value.
   */
  currency: string
  /** The integer of the minor unit: 2550 for 25.50 EUR. null for no value (text-field/money-value). */
  value?: number | null
  /** The first amount. A reset of the form brings it back (text-field/money-form). */
  defaultValue?: number | null
  /**
   * Called at each change of the amount. An empty field, and a text that is not an amount, give null. The app can refuse
   * or limit the amount: the text shows the value of the app when the user leaves the field.
   */
  onValueChange?: (value: number | null) => void
  /**
   * The user can type a negative amount, for example for a refund. The keyboard then has a minus sign. The default is
   * false: a price is not negative. The field always shows and sends a negative amount that the app gives
   * (text-field/money-negative).
   */
  negative?: boolean
  /** The check of the amount, at the same time as the check of a text field (text-field/error-timing). */
  validate?: (value: number | null) => TextFieldValidation
  /** For a field that saves its own value: called at the blur and at Enter, when the user changed the amount. */
  onSave?: (value: number | null) => unknown
  /**
   * The error for a text that is not an amount. It gets a sample amount in the format of the locale. The default is
   * "Type an amount, for example 25.50." (text-field/money-error).
   */
  invalidLabel?: (sample: string) => string
}

/** A sample amount with each decimal digit of the currency: 25.50 EUR, 2550 JPY, 2.550 KWD. */
const SAMPLE = 2550

const typeAnAmount = (sample: string) => `Type an amount, for example ${sample}.`

/** text-field/money-value: the field never shows or sends a part of a minor unit, for example the result of 1.1 * 100. */
const isAmount = (value: number | null | undefined) => value === null || value === undefined || Number.isSafeInteger(value)

export function MoneyField(props: MoneyFieldProps) {
  const { currency, locale, value, defaultValue, onValueChange, negative = false, validate, onSave, name, form, invalidLabel = typeAnAmount, ...field } = props
  const format = (amount: number | null) => (amount === null ? '' : formatMinor(amount, currency, locale))
  const parse = (typed: string) => {
    const amount = parseMinor(typed, currency, locale)
    return amount !== null && amount < 0 && !negative ? null : amount
  }

  const hidden = useRef<HTMLInputElement>(null)
  // The text of the user, from the first key to the validation. null: the text is the format of the amount.
  const [draft, setDraft] = useState<string | null>(null)
  const [amount, setAmount] = useFieldValue<number | null>(hidden, {
    value: isAmount(value) ? value : null,
    defaultValue: isAmount(defaultValue) ? defaultValue : null,
    empty: null,
    onChange: onValueChange,
    form,
    onReset: () => setDraft(null),
  })
  const formatted = format(amount)
  const text = draft ?? formatted

  const wrong = isAmount(value) ? (isAmount(defaultValue) ? undefined : defaultValue) : value
  useEffect(() => {
    if (wrong !== undefined) console.error(`MoneyField: ${wrong} is not an integer of the minor unit. The field shows no amount.`)
  }, [wrong])

  // text-field/money-format: the answer of the app to a key, for example a limit, does not change the text while the user
  // types. A new value that comes at a different time replaces the text, and so does a new currency or locale.
  const key = `${currency} ${String(locale ?? '')}`
  const [seen, setSeen] = useState({ amount, draft, key })
  if (amount !== seen.amount || draft !== seen.draft || key !== seen.key) {
    setSeen({ amount, draft, key })
    const newFormat = key !== seen.key && amount !== null
    const newAmount = amount !== seen.amount && draft === seen.draft && draft !== null && amount !== parse(draft)
    if (newFormat || newAmount) setDraft(null)
  }

  // A text that was not an amount can be one in the new currency: 2.555 is an amount in dinars, but not in euros.
  const onNewFormat = useEffectEvent(() => {
    const typed = draft === null ? null : parse(draft)
    if (typed !== null) setAmount(typed)
  })
  useEffect(() => {
    onNewFormat()
  }, [key])

  const update = (next: string) => {
    const typed = parse(next)
    if (typed !== (draft === null ? amount : parse(draft))) setAmount(typed)
    setDraft(next)
  }

  /** The amount of a text. The app can refuse a change: thus the text on the screen has the amount of the field. */
  const amountOf = (typed: string) => (typed === text ? amount : parse(typed))
  /** A text that is not an amount. The format of the amount of the field is correct, also when the user cannot type it. */
  const isWrong = (typed: string) => typed.trim() !== '' && typed !== formatted && parse(typed) === null

  return (
    <TextFieldBase
      {...field}
      type="amount"
      currency={currency}
      locale={locale}
      // The keyboard for amounts of a phone has no minus sign.
      inputMode={negative ? 'text' : undefined}
      form={form}
      value={text}
      onValueChange={update}
      validate={(typed) => (isWrong(typed) ? invalidLabel(format(SAMPLE)) : validate?.(amountOf(typed)))}
      onSave={onSave ? (typed) => onSave(amountOf(typed)) : undefined}
      toValue={amountOf}
      // text-field/money-format: the field writes the amount in the format of the locale. A text that is not an amount
      // stays (text-field/money-error).
      onCheck={() => {
        if (!isWrong(text)) setDraft(null)
      }}
      resets={false}
      // text-field/money-form: the form sends the integer of the minor unit, not the text.
      hidden={<input ref={hidden} type="hidden" name={name} form={form} value={amount ?? ''} disabled={field.disabled || !name} />}
    />
  )
}
