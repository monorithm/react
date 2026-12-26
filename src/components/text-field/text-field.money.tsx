// The money field (contract: text-field, the clauses text-field/money-*): a Text field of the type amount with a value in
// the minor unit of its currency. The amount is the only truth: the field reads a text only when the user types, and in all
// other cases the text is the format of the amount.
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { copyPlainMinus } from '@monorithm/react/lib/true-minus'
import { TextFieldBase, type TextFieldSingleLineProps, type TextFieldValidation } from './text-field'
import { formatMinor, parseMinor } from './text-field.amount'

type Shared = Omit<
  TextFieldSingleLineProps,
  'variant' | 'type' | 'currency' | 'value' | 'defaultValue' | 'onValueChange' | 'validate' | 'onSave' | 'prefix' | 'startIcon' | 'hint' | 'maxLength' | 'inputMode' | 'lang'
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

/** The text of the user, from the first key to the end of the edit. */
interface Draft {
  text: string
  /** The amount of the text at the time of the key, or null for a text that is not an amount. */
  amount: number | null
  /** The amount before the edit. */
  from: number | null
  /**
   * The user writes the text now: no answer of the app changes it. After the end of the edit, only a text that is not an
   * amount stays (text-field/money-error), and a new amount of the app replaces it.
   */
  isLive: boolean
}

/** An empty text is not an error: the field has no amount. */
const isWrong = ({ text, amount }: Draft) => amount === null && text.trim() !== ''

export function MoneyField(props: MoneyFieldProps) {
  const { currency, locale, value, defaultValue, onValueChange, negative = false, validate, onSave, name, form, invalidLabel = typeAnAmount, ...field } = props
  const format = (minor: number | null) => (minor === null ? '' : formatMinor(minor, currency, locale))
  /** from: the amount before the edit. The user can write it again, also when it is negative (text-field/money-negative). */
  const read = (text: string, from: number | null) => {
    const minor = parseMinor(text, currency, locale)
    return minor !== null && minor < 0 && !negative && minor !== from ? null : minor
  }

  const hidden = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [amount, setAmount] = useFieldValue<number | null>(hidden, {
    value: isAmount(value) ? value : null,
    defaultValue: isAmount(defaultValue) ? defaultValue : null,
    empty: null,
    onChange: onValueChange,
    form,
    onReset: () => setDraft(null),
  })
  const text = draft ? draft.text : format(amount)

  const wrong = isAmount(value) ? (isAmount(defaultValue) ? undefined : defaultValue) : value
  useEffect(() => {
    if (wrong !== undefined) console.error(`MoneyField: ${wrong} is not an integer of the minor unit. The field shows no amount.`)
  }, [wrong])

  // text-field/money-format: the answer of the app to a key, for example a limit, does not change the text while the user
  // types, also when it comes later. After the edit, a new amount replaces the text. A new currency or locale always does.
  const key = `${currency} ${String(locale ?? '')}`
  const [seen, setSeen] = useState({ amount, key })
  if (amount !== seen.amount || key !== seen.key) {
    setSeen({ amount, key })
    const isNewFormat = key !== seen.key && amount !== null
    const isNewAmount = amount !== seen.amount && draft !== null && !draft.isLive && amount !== draft.amount
    if (isNewFormat || isNewAmount) setDraft(null)
  }

  // text-field/money-currency: a text that was not an amount can be one in the new currency: 2.555 is an amount in dinars, but
  // not in euros. A new locale does not do this, because then a text gets a different meaning with no action of the user.
  const onNewCurrency = useEffectEvent(() => {
    if (!draft) return
    const minor = read(draft.text, draft.from)
    if (minor === draft.amount) return
    if (minor !== null) setAmount(minor)
    setDraft({ ...draft, amount: minor })
  })
  useEffect(() => {
    onNewCurrency()
  }, [currency])

  const type = (next: string, isTyping: boolean) => {
    const from = draft ? draft.from : amount
    const minor = read(next, from)
    if (minor !== amount) setAmount(minor)
    setDraft({ text: next, amount: minor, from, isLive: isTyping })
  }

  const toValue = (now: string) => read(now, draft ? draft.from : amount)
  /** The amount of a text. The app can refuse a change: thus the text on the screen has the amount of the field. */
  const amountOf = (now: string) => (now === text ? amount : toValue(now))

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
      onText={type}
      validate={(now) => (draft && isWrong(draft) ? invalidLabel(format(SAMPLE)) : validate?.(amountOf(now)))}
      onSave={onSave ? (now) => onSave(amountOf(now)) : undefined}
      current={amount}
      toValue={toValue}
      // text-field/money-format: the field writes the amount in the format of the locale. A text that is not an amount
      // stays (text-field/money-error).
      onEditEnd={() => {
        if (draft) setDraft(isWrong(draft) ? { ...draft, isLive: false } : null)
      }}
      // text-field/money-minus: a program that gets a copy of the amount reads its sign.
      onClipboard={copyPlainMinus}
      resets={false}
      // text-field/money-form: the form sends the integer of the minor unit, not the text.
      hidden={<input ref={hidden} type="hidden" name={name} form={form} value={amount ?? ''} disabled={field.disabled || !name} />}
    />
  )
}
