// The Radio group of the language (contract: ir/contracts/radio-group.json). Base UI gives the behavior and the
// accessibility: the roles, the arrow keys, and the value for the form. The tokens and the geometry of the contract give
// the look: each size comes from --mono-radio-group-*.
import { RadioGroup as BaseGroup } from '@base-ui/react/radio-group'
import { type FocusEvent, type ReactNode, type Ref, useId, useLayoutEffect, useRef, useState } from 'react'
import { ChoiceMessage } from '@monorithm/react/lib/choice-message'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { DESCRIPTION } from '@monorithm/react/lib/row'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { focusOption, useFocusRef } from '@monorithm/react/hooks/use-focus-ref'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { RadioGroupContext, type RadioGroupVariant } from './radio-group.context'
import { radioGroupLabel, radioGroupMessage, radioGroupName, radioGroupOptional, radioGroupVars } from './radio-group.variants'

export interface RadioGroupProps {
  /** The name of the group, for example "Delivery method" (radio-group/name). */
  label: ReactNode
  /** list: rows (the default). cards: option cards, for choices with a price or a time. */
  variant?: RadioGroupVariant
  /** One line of help text below the options (radio-group/help). */
  help?: ReactNode
  /** The error: how to correct the selection. It replaces the help text (radio-group/error). The app removes it. */
  error?: ReactNode
  /** An optional group: its name ends with the word optional (radio-group/optional). A necessary group has no mark. */
  optional?: boolean
  /** The word after the name of an optional group. The default is "(optional)". */
  optionalLabel?: ReactNode
  /** The value of the selected option, or null for no selection. */
  value?: string | null
  /** The value at the start and after a reset of the form (radio-group/reset). */
  defaultValue?: string | null
  /** Called at the change of the selection, with the value of the selected option. A reset to no selection gives null. */
  onValueChange?: (value: string | null) => void
  /** The form sends the value of the selected option under this name (radio-group/form). */
  name?: string
  /** The id of the form, for a group that is outside its form. */
  form?: string
  disabled?: boolean
  /** The cause of the disabled state of the full group. It replaces the help text (radio-group/help). */
  disabledReason?: ReactNode
  /** Only assistive technology tells it. The browser does not examine the group (radio-group/necessary). */
  required?: boolean
  /** Called when the focus goes into the group. A move between two options does not call it. */
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  /** Called when the focus goes out of the group. */
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** The id of the group. The group also gets aria-describedby and each data attribute. */
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The option that takes the focus: the selected option, or the first available option. */
  ref?: Ref<HTMLElement>
  /** The options: Radio elements (radio-group.radio.tsx). */
  children: ReactNode
}

export function RadioGroup({
  label,
  variant = 'list',
  help,
  error: newError,
  optional,
  optionalLabel = '(optional)',
  value,
  defaultValue,
  onValueChange,
  name,
  form,
  disabled,
  disabledReason,
  required,
  onFocus,
  onBlur,
  className,
  ref,
  'aria-describedby': description,
  children,
  ...rest
}: RadioGroupProps) {
  const emit = useMoment('radio-group')
  const labelId = useId()
  const messageId = useId()
  const group = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useFieldValue<string | null>(group, { value, defaultValue, empty: null, onChange: onValueChange, form })
  // radio-group/motion: the last input. A key selects spring-quick for the dot, a pointer selects spring-control.
  const [input, setInput] = useState<'pointer' | 'keyboard'>('pointer')
  // radio-group/keyboard: Base UI moves the Tab stop with the focus only. After a reset, or a new value from the app, the
  // Tab stop must go to the selected option. A value with no available option leaves the Tab stop to Base UI.
  const [found, setFound] = useState(true)
  useLayoutEffect(() => {
    setFound(focusOption(group.current)?.getAttribute('aria-checked') === 'true')
  })
  useFocusRef(ref, () => focusOption(group.current))
  // radio-group/error: an error that the app changes at the blur waits for the end of the press.
  const error = useSteady(newError)
  const text = disabled && disabledReason ? disabledReason : help
  const problem = disabled ? undefined : error
  // radio-group/moment: the error emits one moment, in the frame in which it shows.
  useErrorMoment(emit, Boolean(problem))
  return (
    <BaseGroup
      {...rest}
      ref={group}
      data-mono="radio-group"
      data-variant={variant}
      data-input={input}
      aria-labelledby={labelId}
      aria-describedby={describedBy(description, Boolean(problem || text) && messageId)}
      // radio-group/necessary: the property required of Base UI starts the check of the browser.
      aria-required={required || undefined}
      {...(problem ? { 'aria-invalid': true } : null)}
      name={name}
      form={form}
      value={selected}
      disabled={disabled}
      onKeyDownCapture={() => setInput('keyboard')}
      onPointerDownCapture={() => setInput('pointer')}
      onFocus={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onFocus?.(event)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.(event)
      }}
      // radio-group/moment: the moment comes at the change of the selection, not at the end of the dot motion.
      onValueChange={(next: unknown) => {
        emit('select')
        setSelected(next as string)
      }}
      className={cx('flex flex-col', variant === 'cards' && 'gap-(--mono-radio-group-cards-gap)', radioGroupVars, className)}
    >
      <span id={labelId} data-part="label" className={cx(radioGroupName, radioGroupLabel[variant])}>
        {label}
        {optional ? (
          <>
            {' '}
            <span data-part="optional" className={radioGroupOptional}>
              {optionalLabel}
            </span>
          </>
        ) : null}
      </span>
      {/* A new object at each render: each option renders again after a reset. Thus React writes its state to the native
          control, also when the value is the same (see useFormReset). */}
      <RadioGroupContext.Provider value={{ variant, invalid: Boolean(problem), tabStop: found ? (selected ?? undefined) : undefined }}>
        {children}
      </RadioGroupContext.Provider>
      <ChoiceMessage id={messageId} help={text} error={problem} helpClass={DESCRIPTION} className={radioGroupMessage[variant]} />
    </BaseGroup>
  )
}
