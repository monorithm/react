// The location of an address (contract: ir/contracts/address-field.json): an area from a list, or a map pin. The field asks
// for the location of the device only after a press on the location button (address-field/permission).
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { IconPin } from '@monorithm/react/icons'
import { ChoiceMessage } from '@monorithm/react/lib/choice-message'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { languageDirection } from '@monorithm/react/lib/language'
import { Button } from '../button'
import { Radio, RadioGroup } from '../radio-group'
import { SegmentedControl } from '../segmented-control'
import { fieldGroup, fieldHelp, fieldLabel, fieldLabelText, fieldOptional } from '../text-field/text-field.variants'
import { type AddressFieldOption, type AddressFieldTexts, languageOf, listOf } from './address-field.format'
import { type AddressState, LOCATION } from './address-field.state'
import { addressLocation, addressPin, addressStatus, addressVars } from './address-field.variants'

/** A position of the device or of the map, in degrees, with its accuracy in meters. */
export interface AddressFieldPosition {
  latitude: number
  longitude: number
  accuracy?: number
}
/** The location: an area is approximate, and a pin is precise (address-field/location). */
export type AddressFieldLocation = { type: 'area'; area: string } | ({ type: 'pin' } & AddressFieldPosition)

/** The location that the address needs. */
export interface AddressFieldLocationSpec {
  /** The name: "Location for the courier". */
  label: string
  /** The address is not complete with no location. */
  required?: boolean
  /** The areas, for example the delivery zones of the region. With no areas, only a pin is possible. A saved area that is not in the list stays. */
  areas?: readonly AddressFieldOption[] | ((values: AddressFieldTexts) => readonly AddressFieldOption[])
  /** A pin is possible. The default is true with no areas. With false, a region with no areas has no location. */
  pin?: boolean
  /** Who sees the pin. It shows before the user selects the location button. */
  pinHelp?: string
  /** The map of the app, with the pin. A press on the map can move the pin with `setPin`. */
  map?: (pin: AddressFieldPosition | undefined, setPin: (position: AddressFieldPosition) => void) => ReactNode
  /**
   * Reads the location of the device. The default is the Geolocation API of the browser. A different address of the app stops the
   * request, because the location is for the address that the user sees at the press.
   */
  locate?: () => Promise<AddressFieldPosition>
}

/** The texts of the location. The defaults are English. */
export interface AddressFieldLocationMessages {
  /** The two types of location, and the name of the list of areas. */
  area: string
  pin: string
  areas: string
  areaHelp: string
  /** The location button. */
  locate: string
  locating: string
  noPin: string
  pinSet: (accuracy: number | undefined) => string
  /** The user or the system refuses the location (address-field/refused). */
  refused: string
  notAvailable: string
  missingLocation: string
  /** The description of a necessary pin, for assistive technology (address-field/required). */
  required?: string
}

export const addressLocationMessages: AddressFieldLocationMessages = {
  area: 'Area',
  pin: 'Map pin',
  areas: 'Areas',
  areaHelp: 'An area is approximate. It does not use the location of the device.',
  locate: 'Use the current location',
  locating: 'Waiting for the location',
  noPin: 'No pin',
  pinSet: (accuracy) => (accuracy === undefined ? 'The pin is set.' : `The pin is set. Accuracy: ${Math.round(accuracy)} m.`),
  refused: 'No permission for the location. Continue with the address, or try again.',
  notAvailable: 'The location is not available. Continue with the address, or try again.',
  missingLocation: 'Select a location.',
  required: 'Required.',
}

/** The code of the Geolocation API for a refused permission. */
const REFUSED = 1
/**
 * The device gives an error after this time, in ms. With no limit, a device with no signal can wait and never answer. The
 * button is available again after the same time: a browser gives no answer when the user closes its question.
 */
const LOCATE_TIME = 30_000
const locateDevice = (): Promise<AddressFieldPosition> =>
  new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('No geolocation'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }),
      reject,
      { enableHighAccuracy: true, timeout: LOCATE_TIME },
    )
  })

interface LocationProps {
  spec: AddressFieldLocationSpec
  /** The language of the format. */
  lang?: string
  address: AddressState
  messages: AddressFieldLocationMessages
  /** The error of the app for the location. */
  error?: string
  optionalLabel: ReactNode
  disabled?: boolean
  /** The start of the names of the hidden inputs. */
  name?: string
  form?: string
}

/** A name with its own language and direction (address-field/language). */
const AreaName = ({ lang, children }: { lang?: string; children: string }) => (
  <bdi lang={lang} dir={languageDirection(lang)}>
    {children}
  </bdi>
)

export function AddressLocationField({ spec, lang, address, messages, error: given, optionalLabel, disabled = false, name, form }: LocationProps) {
  const emit = useMoment('address-field')
  const labelId = useId()
  const errorId = useId()
  const helpId = useId()
  const requiredId = useId()
  const value = address.value.location
  const pin = value?.type === 'pin' ? value : undefined
  const area = value?.type === 'area' ? value.area : null
  const list = listOf(spec.areas, address.value.values)
  // address-field/location: a saved location stays and shows, also when the app does not have it now.
  const areas = area === null || list.some((option) => option.value === area) ? list : [...list, { value: area, label: area }]
  const canPin = pin !== undefined || (spec.pin ?? list.length === 0)
  // With no selection of the user, an area comes first: it needs no permission.
  const [selected, setSelected] = useState(value?.type)
  const type = areas.length === 0 ? 'pin' : canPin ? (value?.type ?? selected ?? 'area') : 'area'

  const [state, setState] = useState<'idle' | 'locating' | 'refused' | 'failed'>('idle')
  // A late answer changes nothing after the user selects an area or leaves the page, in a disabled field, and in a different
  // address of the app. The map of the app can also call the function of an old render.
  const request = useRef(0)
  const off = useRef(disabled)
  useEffect(() => {
    off.current = disabled
    return () => {
      off.current = true
      request.current += 1
      setState('idle')
    }
  }, [disabled, address.source])
  const setPin = ({ latitude, longitude, accuracy }: AddressFieldPosition) => {
    if (off.current) return
    request.current += 1
    setState('idle')
    address.changeLocation({ type: 'pin', latitude, longitude, accuracy })
  }
  const locate = () => {
    const current = (request.current += 1)
    setState('locating')
    // address-field/refused: a location that comes after this time still sets the pin.
    setTimeout(() => {
      if (current === request.current) setState((now) => (now === 'locating' ? 'failed' : now))
    }, LOCATE_TIME)
    // A function of the app can also stop with an error before it gives its promise.
    new Promise<AddressFieldPosition>((resolve) => resolve((spec.locate ?? locateDevice)())).then(
      (position) => {
        if (current !== request.current) return
        setPin(position)
        emit('success')
      },
      (reason: { code?: number } | undefined) => {
        if (current === request.current) setState(reason?.code === REFUSED ? 'refused' : 'failed')
      },
    )
  }
  const select = (next: string) => {
    request.current += 1
    setState('idle')
    setSelected(next === 'pin' ? 'pin' : 'area')
    address.changeLocation(undefined)
  }
  const status =
    state === 'locating' ? messages.locating
    : state === 'refused' ? messages.refused
    : state === 'failed' ? messages.notAvailable
    : pin ? messages.pinSet(pin.accuracy)
    : messages.noPin
  // address-field/error-timing: a change of the error waits for the end of a press.
  const steady = useSteady(address.shown.includes(LOCATION) ? messages.missingLocation : given)
  // During the wait for the device, the user has selected a location.
  const text = state === 'locating' ? undefined : steady
  const wrong = Boolean(text)
  const error = wrong ? errorId : undefined
  // The list of the areas tells it by itself. A group and a button cannot.
  const required = spec.required && type === 'pin'
  useErrorMoment(emit, wrong || state === 'refused' || state === 'failed')

  return (
    // address-field/role: the location is one field of the address. Its name and its error are on the group.
    <div
      data-mono="address-field"
      data-part="location"
      data-name={LOCATION}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={error}
      aria-invalid={wrong || undefined}
      {...address.focusOf(LOCATION)}
      className={cx(fieldGroup, addressVars, 'w-full')}
    >
      <div className={addressLocation}>
        <div id={labelId} className={fieldLabel}>
          <span className={fieldLabelText}>{spec.label}</span>
          {spec.required ? null : (
            <>
              {' '}
              <span data-part="optional" className={fieldOptional}>
                {optionalLabel}
              </span>
            </>
          )}
        </div>
        {areas.length > 0 && canPin ? (
          <SegmentedControl
            label={spec.label}
            segments={[
              { value: 'area', label: messages.area },
              { value: 'pin', label: messages.pin },
            ]}
            value={type}
            disabled={disabled}
            aria-describedby={error}
            onValueChange={select}
          />
        ) : null}
        {type === 'area' ? (
          <RadioGroup
            label={messages.areas}
            help={messages.areaHelp}
            value={area}
            required={spec.required}
            disabled={disabled}
            aria-describedby={error}
            onValueChange={(next) => address.changeLocation(next === null ? undefined : { type: 'area', area: next })}
          >
            {areas.map((option) => (
              <Radio key={option.value} value={option.value} label={languageOf(lang, option.label) ? <AreaName lang={lang}>{option.label}</AreaName> : option.label} />
            ))}
          </RadioGroup>
        ) : (
          <div className={addressPin}>
            {spec.map ? (
              <div data-part="map" className="w-full">
                {spec.map(pin, setPin)}
              </div>
            ) : null}
            <ChoiceMessage id={helpId} help={spec.pinHelp} helpClass={fieldHelp} />
            <Button
              data-part="locate"
              startIcon={<IconPin />}
              loading={state === 'locating'}
              loadingLabel={messages.locating}
              disabled={disabled}
              aria-describedby={describedBy(required && requiredId, Boolean(spec.pinHelp) && helpId, error)}
              onClick={locate}
            >
              {messages.locate}
            </Button>
            {required ? (
              <span id={requiredId} hidden>
                {messages.required}
              </span>
            ) : null}
            {/* address-field/role: assistive technology hears each new state of the pin. */}
            <div role="status" data-part="location-status" className={addressStatus}>
              {status}
            </div>
          </div>
        )}
      </div>
      {wrong ? <ChoiceMessage id={errorId} error={text} helpClass={fieldHelp} /> : null}
      {name && area !== null ? <input type="hidden" name={`${name}.area`} form={form} value={area} disabled={disabled} /> : null}
      {name && pin ? (
        <>
          <input type="hidden" name={`${name}.latitude`} form={form} value={pin.latitude} disabled={disabled} />
          <input type="hidden" name={`${name}.longitude`} form={form} value={pin.longitude} disabled={disabled} />
        </>
      ) : null}
    </div>
  )
}
