// The Address field of the language (contract: ir/contracts/address-field.json). The app gives the format of each country,
// and the country sets the parts, their labels, and their sequence. address-field.part.tsx renders one part,
// address-field.location.tsx renders the area and the pin, and address-field.format.ts has the types and the lines.
// The state of the full address is in address-field.state.ts.
import { type FocusEvent, type Ref, useId, useMemo, useRef } from 'react'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { Alert } from '../alert'
import { dataOf } from '../combobox/combobox.control'
import type { PhoneFieldMessages } from '../phone-field'
import { isCountry, regionWords } from '../phone-field/phone-field.number'
import { type AddressFieldFormat, type AddressFieldTexts, autofillOf, countryName, hasLocation, isPersonal, type PartErrors } from './address-field.format'
import {
  type AddressFieldLocation,
  AddressLocationField,
  type AddressFieldLocationMessages,
  addressLocationMessages,
  type AddressFieldLocationSpec,
} from './address-field.location'
import { AddressChoice, AddressPartField } from './address-field.part'
import { COUNTRY, LOCATION, useAddress } from './address-field.state'
import { addressCell, addressForm, addressShare } from './address-field.variants'

/** The value of an address: the country, the texts of its parts, and the location. */
export interface AddressFieldValue {
  /** The region code: "DE". */
  country: string
  /** The texts. The phone number is E.164 (address-field/phone). */
  values: AddressFieldTexts
  location?: AddressFieldLocation
}

/** The texts of the address field. The defaults are English: an app gives the texts in the language of the user. */
export interface AddressFieldMessages extends AddressFieldLocationMessages, PartErrors {
  /** The label of the country. */
  country: string
  /** The word after the label of an optional part. */
  optional: string
  /** The title of the summary: the number of the fields to correct (address-field/summary). */
  summary: (total: number) => string
  /** The texts of the phone field. */
  phone?: Partial<PhoneFieldMessages>
}

export const addressFieldMessages: AddressFieldMessages = {
  ...addressLocationMessages,
  country: 'Country or region',
  optional: '(optional)',
  missingText: 'Type a value.',
  missingOption: 'Select an option.',
  summary: (total) => (total === 1 ? 'Correct 1 field to continue.' : `Correct ${total} fields to continue.`),
}

export interface AddressFieldProps {
  /** The name of the group: "Delivery address" (address-field/role). */
  label: string
  /** The format of each country that the app accepts (address-field/formats). */
  formats: readonly AddressFieldFormat[]
  value?: AddressFieldValue
  /**
   * The first address. A reset of the form brings it back (address-field/reset). The default country is the region of the
   * locale, or the first format. An address of a country with no format shows no country: the user selects one.
   */
  defaultValue?: Partial<AddressFieldValue>
  /** Called at each change. `complete` is true when no necessary part is empty and each part is correct. */
  onValueChange?: (value: AddressFieldValue, details: { complete: boolean }) => void
  /** The area or the pin, when a person must find the place (address-field/location). */
  location?: AddressFieldLocationSpec
  /**
   * The locale of the page, for the names and for the default country. The default is the locale of the platform. Always
   * give it when a server renders the page: the locale of the server can be different.
   */
  locale?: Intl.LocalesArgument
  messages?: Partial<AddressFieldMessages>
  /**
   * The errors of the app, for example of the server: `{ city: 'We do not deliver to this city.' }`. The names are the parts of
   * the country, `country`, and `location`. The error of the field itself comes first (address-field/error-timing).
   */
  errors?: Partial<Record<string, string>>
  /**
   * The autofill group, when a form has two addresses: "shipping" or "billing". Without it, the browser fills the two with the
   * same address. "off" is no autofill (address-field/autofill).
   */
  autoComplete?: string
  disabled?: boolean
  /** The cause of the disabled state. It shows below the country (address-field/disabled). */
  disabledReason?: string
  /** The form sends each part under this name: "delivery.city". Use a form with the method post (address-field/privacy). */
  name?: string
  /** The id of the form, for an address that is outside its form. */
  form?: string
  /** Called when the focus comes into the address. All its parts are one field (address-field/field-focus). */
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  /** Called when the focus goes out of the address, not when it goes to a different part (address-field/field-focus). */
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** The id of the group. The group also gets the classes, the attributes data-*, and aria-describedby. */
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The control of the country: the first control of the address. */
  ref?: Ref<HTMLElement>
}

export function AddressField(props: AddressFieldProps) {
  const { label, formats, location: spec, locale, disabled, name, form } = props
  const messages = withMessages(addressFieldMessages, props.messages)
  const root = useRef<HTMLDivElement>(null)
  const summaryId = useId()
  const address = useAddress(props, messages, root)
  const { format, round } = address
  // address-field/error-timing: the summary moves the parts, thus its change also waits for the end of a press.
  const sent = useSteady(address.sent)
  const { country } = address.value
  const parts = format?.parts ?? []
  /** address-field/disabled: a disabled address shows no error. */
  const errorOf = (part: string) => (disabled ? undefined : props.errors?.[part])

  const language = locale === undefined ? undefined : String(locale)
  const countries = useMemo(() => {
    const sequence = new Intl.Collator(locale)
    const wordsOf = regionWords(locale)
    return formats
      .map((item) => ({ value: item.country, label: countryName(item, locale), keywords: isCountry(item.country) ? wordsOf(item.country) : item.country }))
      .sort((a, b) => sequence.compare(a.label, b.label))
  }, [formats, language])
  const labelOf = (part: string) => (part === COUNTRY ? messages.country : part === LOCATION ? spec?.label : parts.find((item) => item.part === part)?.label) ?? part
  const nameOf = (part: string) => (name === undefined ? undefined : `${name}.${part}`)

  return (
    <div
      {...dataOf(props)}
      ref={root}
      id={props.id}
      data-mono="address-field"
      role="group"
      aria-label={label}
      aria-describedby={describedBy(props['aria-describedby'], sent.length > 0 && summaryId)}
      className={cx(addressForm, props.className)}
    >
      <div data-part="country" data-name={COUNTRY} className={cx(addressCell, addressShare.full)}>
        <AddressChoice
          ref={props.ref}
          label={messages.country}
          options={countries}
          value={format ? country : ''}
          onChange={address.changeCountry}
          help={format?.note}
          // address-field/country: the app has no format for the country of a saved address.
          error={address.shown.includes(COUNTRY) ? messages.missingOption : errorOf(COUNTRY)}
          required
          autoComplete={autofillOf(props.autoComplete, 'country')}
          disabled={disabled}
          disabledReason={props.disabledReason}
          name={nameOf(COUNTRY)}
          form={form}
          {...address.focusOf(COUNTRY)}
        />
      </div>
      {sent.length > 0 ? (
        <div data-part="summary" className={cx(addressCell, addressShare.full)}>
          <Alert id={summaryId} tone="danger" title={messages.summary(sent.length)} text={new Intl.ListFormat(locale, { type: 'conjunction' }).format(sent.map(labelOf))} />
        </div>
      ) : null}
      {parts.map((part) => (
        // A personal part stays when the country changes. Each other part is new.
        <div
          key={`${round}-${isPersonal(part.part) ? '' : country}-${part.part}`}
          data-part="part"
          data-name={part.part}
          className={cx(addressCell, addressShare[part.width ?? 'full'])}
        >
          <AddressPartField
            part={part}
            lang={format?.lang}
            address={address}
            messages={messages}
            locale={locale}
            error={errorOf(part.part)}
            group={props.autoComplete}
            disabled={disabled}
            name={nameOf(part.part)}
            form={form}
          />
        </div>
      ))}
      {spec && hasLocation(spec, address.value) ? (
        <AddressLocationField
          key={`${round}-${country}`}
          spec={spec}
          lang={format?.lang}
          address={address}
          messages={messages}
          error={errorOf(LOCATION)}
          optionalLabel={messages.optional}
          disabled={disabled}
          name={name}
          form={form}
        />
      ) : null}
    </div>
  )
}
