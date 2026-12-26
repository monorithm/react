// The Option group of the language (contract: option-group). Base UI (Radio group) gives the behavior and the
// accessibility: a radio group, a radio button for each option, the arrow keys, and the value for the form. The tokens
// and the geometry of the contract give the look (option-group.variants.ts, components.css).
import { DirectionProvider, type TextDirection, useDirection } from '@base-ui/react/direction-provider'
import { Radio as BaseRadio } from '@base-ui/react/radio'
import { RadioGroup as BaseGroup } from '@base-ui/react/radio-group'
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { useFocusExit } from '@monorithm/react/hooks/use-focus-exit'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { IconError } from '@monorithm/react/icons'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { fieldError, fieldHelp, fieldLabel, fieldLabelText, fieldMessageIcon, fieldOptional } from '../text-field/text-field.variants'
import {
  optionBox,
  optionGroupField,
  optionGroupOptions,
  type OptionState,
  optionText,
  optionTextCopies,
  optionTextLayer,
  optionTextUnavailable,
} from './option-group.variants'

/** One option of the group. */
export interface OptionGroupOption {
  value: string
  /** The text of the option, for example "Medium". It is also the accessible name (option-group/role). */
  label: string
  /** The option is not available. It stays in its place, and the user cannot select it (option-group/unavailable). */
  disabled?: boolean
  /** The cause, for assistive technology, for example "Not in stock". Also show it in the help text. */
  disabledReason?: string
}

export interface OptionGroupProps {
  /** The name of the group, above the options, for example "Size" (option-group/name). */
  label: ReactNode
  /** The options: two to eight short options (option-group/use). */
  options: readonly OptionGroupOption[]
  /** The value of the selected option. null: the app controls the group, and no option is selected. */
  value?: string | null
  /**
   * The selected option at the start and after a reset of the form. With no value, the group starts with no selection
   * (option-group/form). null: a reset gives no selection, also when the app controls the group.
   */
  defaultValue?: string | null
  /**
   * Called at the change of the selection, with the value of the selected option. A reset of the form brings defaultValue
   * back, or the value of the first render. It calls the function only if the value changed. The value is null only at a
   * reset to no selection.
   */
  onValueChange?: (value: string | null) => void
  /** One line of help text below the options, for example the cause of an option that is not available. */
  help?: ReactNode
  /** The error. It replaces the help text. It stays until the app removes it (option-group/error). */
  error?: ReactNode
  /** An optional field: the label ends with the word optional. A necessary field has no mark. */
  optional?: boolean
  /** The word after the label of an optional field. The default is "(optional)". */
  optionalLabel?: ReactNode
  disabled?: boolean
  /** The cause of the disabled state. It replaces the help text when the group is disabled (option-group/disabled). */
  disabledReason?: ReactNode
  /** Tells assistive technology that a selection is necessary. It adds no check of the browser: the app shows the error. */
  required?: boolean
  /** The form sends the value of the selected option under this name (option-group/form). */
  name?: string
  /** The id of the form, for a group that is outside its form. */
  form?: string
  /** Called when the focus comes into the group. A move from option to option does not call it. */
  onFocus?: (event: FocusEvent<HTMLDivElement>) => void
  /** Called when the focus leaves the group. A move from option to option does not call it. */
  onBlur?: (event: FocusEvent<HTMLDivElement>) => void
  /** The id of the radio group. A link to it moves the focus to the selected option, or to the first available option. */
  id?: string
  /** The class names of the root. The other attributes are on the radio group. */
  className?: string
  'aria-describedby'?: string
  /** The radio group. Its focus() moves the focus to the selected option, or to the first available option. */
  ref?: Ref<HTMLDivElement>
}

/** The direction of the layout of an element: the CSS direction, or the dir attribute of an ancestor. */
const directionOf = (element: HTMLElement): TextDirection =>
  getComputedStyle(element).direction === 'rtl' || element.closest('[dir]')?.getAttribute('dir')?.toLowerCase() === 'rtl' ? 'rtl' : 'ltr'

/** The focus comes from outside the group, or it leaves the group. */
const crosses = (event: FocusEvent<HTMLDivElement>): boolean => !event.currentTarget.contains(event.relatedTarget)

/** A key event of Base UI: the component can stop the handler of Base UI. */
type BaseKeyEvent = KeyboardEvent<HTMLDivElement> & { preventBaseUIHandler: () => void }

const OPTION = '[role="radio"]'
const AVAILABLE = `${OPTION}:not([aria-disabled="true"])`

/** One option: the box, its text, and the cause when it is not available. */
function Option({ option, tabIndex, state }: { option: OptionGroupOption; tabIndex: number; state: OptionState }) {
  const { value, label, disabledReason } = option
  const ref = useRef<HTMLElement>(null)
  // option-group/keyboard: when the option with the focus goes away, the focus goes to the nearest available option.
  useFocusExit(ref, '[role="radiogroup"]', OPTION)
  const reasonId = useId()
  const reason = state.unavailable && disabledReason ? reasonId : undefined
  return (
    <BaseRadio.Root
      ref={ref}
      value={value}
      disabled={state.unavailable}
      tabIndex={tabIndex}
      aria-describedby={reason}
      data-part="option"
      className={optionBox(state)}
    >
      {/* option-group/direction: the text has its own direction. Thus "5+" stays "5+" in a right-to-left layout. */}
      <span dir="auto" data-part="text" className={optionText}>
        <span className={cx(optionTextLayer, state.unavailable && optionTextUnavailable)}>{label}</span>
        {optionTextCopies.map((copy) => (
          <span key={copy} aria-hidden="true" className={cx(optionTextLayer, copy)}>
            {label}
          </span>
        ))}
      </span>
      {reason ? (
        <span id={reason} hidden>
          {disabledReason}
        </span>
      ) : null}
    </BaseRadio.Root>
  )
}

export function OptionGroup({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  help,
  error: newError,
  optional = false,
  optionalLabel = '(optional)',
  disabled = false,
  disabledReason,
  required = false,
  name,
  form,
  onFocus,
  onBlur,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: OptionGroupProps) {
  const emit = useMoment('option-group')
  const uid = useId()
  const labelId = `${uid}-label`
  const messageId = `${uid}-message`
  const group = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => group.current as HTMLDivElement, [])

  // option-group/form: null means no selection.
  const [current, setCurrent] = useFieldValue<string | null>(group, { value, defaultValue, empty: null, onChange: onValueChange, form })

  // option-group/keyboard: the one option that Tab goes to. Base UI finds it only at the first render, thus it is not
  // correct after a reset of the form or after a change by the app. The component gives it at each render.
  const selected = options.findIndex((o) => o.value === current)
  const stop = selected >= 0 ? selected : Math.max(0, options.findIndex((o) => !o.disabled))

  // option-group/direction: Base UI reads the direction from its context. The group gives it the direction of the layout.
  // Thus the left arrow key selects the option at the left, also in right-to-left.
  const contextDirection = useDirection()
  const [layoutDirection, setLayoutDirection] = useState<TextDirection | null>(null)
  const direction = layoutDirection ?? contextDirection
  const readDirection = () => {
    if (group.current) setLayoutDirection(directionOf(group.current))
  }
  useLayoutEffect(readDirection, [])

  // option-group/error: an error that the app changes at the blur waits for the end of the press.
  const error = useSteady(newError)
  // option-group/moment and option-group/disabled: a disabled group shows its cause and no error.
  const invalid = !disabled && Boolean(error)
  useErrorMoment(emit, invalid)

  // The app can remove the option that has the focus. The browser then gives the focus to the body, with no event in
  // React. Each option gives the focus to the nearest available option (useFocusExit). If there is none, the group takes
  // the focus back: this microtask comes after the microtask of the option.
  const hasFocus = useRef(false)
  useLayoutEffect(() => {
    queueMicrotask(() => {
      const element = group.current
      if (hasFocus.current && element && element.ownerDocument.activeElement === element.ownerDocument.body) element.focus()
    })
  }, [options])

  const focusIn = (event: FocusEvent<HTMLDivElement>) => {
    readDirection()
    if (!hasFocus.current && crosses(event)) onFocus?.(event)
    hasFocus.current = true
    // The focus of the group itself, from ref.current.focus() or from a link to its id, goes to the option of Tab.
    if (event.target === event.currentTarget) event.currentTarget.querySelector<HTMLElement>(`${OPTION}[tabindex="0"]`)?.focus()
  }
  const focusOut = (event: FocusEvent<HTMLDivElement>) => {
    if (!crosses(event)) return
    hasFocus.current = false
    onBlur?.(event)
  }
  // After an arrow key, Base UI selects the next option that gets the focus. A key that moves nothing must not do this: the
  // focus can go to a different option later, for example when the app removes the selected one.
  const keyStart = (event: BaseKeyEvent) => {
    const others = [...event.currentTarget.querySelectorAll(AVAILABLE)].some((o) => o !== event.target)
    if (!others || event.altKey || event.ctrlKey || event.metaKey) event.preventBaseUIHandler()
  }
  // option-group/keyboard: Base UI does not go around the end of the group from an option that is not available. The focus
  // is there when this option is the selected one, or when it is not available from now on.
  const arrowKey = (event: BaseKeyEvent) => {
    const { key, currentTarget, altKey, ctrlKey, metaKey } = event
    const forward = key === 'ArrowDown' || key === (direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
    const back = key === 'ArrowUp' || key === (direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft')
    if ((!forward && !back) || altKey || ctrlKey || metaKey) return
    const all = [...currentTarget.querySelectorAll<HTMLElement>(OPTION)]
    const index = all.findIndex((o) => o === event.target)
    if (index < 0 || all[index]?.matches(AVAILABLE)) return
    const next = [...all.slice(index + 1), ...all.slice(0, index)].filter((o) => o.matches(AVAILABLE)).at(forward ? 0 : -1)
    if (!next) return
    event.preventBaseUIHandler()
    event.preventDefault()
    event.stopPropagation()
    // After an arrow key, Base UI selects the option that gets the focus. It knows the key after the next render, thus the
    // focus moves in a microtask, as in Base UI.
    queueMicrotask(() => next.focus())
  }
  // A press on the free space between two options, or on an option that is not available, does not move the focus.
  const pressStart = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target as Element).closest(AVAILABLE)) event.preventDefault()
  }

  const text = disabled && disabledReason ? disabledReason : help
  return (
    <div data-mono="option-group" className={cx(optionGroupField, className)}>
      <div id={labelId} data-part="label" className={fieldLabel}>
        <span className={fieldLabelText}>{label}</span>
        {optional ? (
          <>
            {' '}
            <span data-part="optional" className={fieldOptional}>
              {optionalLabel}
            </span>
          </>
        ) : null}
      </div>
      <DirectionProvider direction={direction}>
        <BaseGroup
          {...data}
          ref={group}
          id={id}
          data-part="options"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-describedby={describedBy((invalid || Boolean(text)) && messageId, description)}
          aria-invalid={invalid || undefined}
          // Base UI does not get the property required: it gives it to the native inputs, and the browser then stops the
          // form with its own message.
          aria-required={required || undefined}
          name={name}
          form={form}
          value={current}
          disabled={disabled}
          onFocus={focusIn}
          onBlur={focusOut}
          onKeyDownCapture={keyStart}
          onKeyDown={arrowKey}
          onMouseDown={pressStart}
          // option-group/moment: the moment comes at the change. A press on the selected option makes no change.
          onValueChange={(next: unknown) => {
            if (next === current) return
            emit('select')
            setCurrent(next as string)
          }}
          className={optionGroupOptions}
        >
          {options.map((o, i) => (
            <Option
              key={o.value}
              option={o}
              tabIndex={i === stop ? 0 : -1}
              state={{ selected: i === selected, unavailable: Boolean(o.disabled), disabled, invalid }}
            />
          ))}
        </BaseGroup>
      </DirectionProvider>
      {invalid ? (
        <div id={messageId} data-part="error" className={fieldError}>
          <span data-part="error-icon" className={fieldMessageIcon}>
            <IconError />
          </span>
          <span>{error}</span>
        </div>
      ) : text ? (
        <div id={messageId} data-part="help" className={fieldHelp}>
          {text}
        </div>
      ) : null}
    </div>
  )
}
