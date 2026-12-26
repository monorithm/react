// The Switch of the language (contract: ir/contracts/switch.json). Base UI gives the behavior and the accessibility.
// The tokens and the geometry of the contract give the look: each size comes from --mono-switch-* (components.css).
import { Switch as Base } from '@base-ui/react/switch'
import { type FocusEvent, type ReactNode, type Ref, useId, useRef } from 'react'
import { ChoiceMessage } from '@monorithm/react/lib/choice-message'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { DESCRIPTION, LABEL, TEXT } from '@monorithm/react/lib/row'
import { switchKnob, switchRow, switchTrack, switchVars } from './switch.variants'

export interface SwitchProps {
  /** The name: the item that is on, not an action. "Alerts", not "Disable alerts" (switch/name). */
  label: ReactNode
  /** Help text under the label. */
  help?: ReactNode
  /** The error, for example the cause when the change did not apply. It replaces the help text (switch/error). */
  error?: ReactNode
  /** The cause of the disabled state. It replaces the help text when the switch is disabled (switch/disabled). */
  disabledReason?: ReactNode
  checked?: boolean
  /** The state at the start and after a reset of the form (switch/reset). */
  defaultChecked?: boolean
  /**
   * Called at the change of the state, with the new state. The change applies immediately (switch/immediate). A reset of
   * the form also calls it.
   */
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  /** The form sends the value under this name when the switch is on (switch/form). */
  name?: string
  /** The value that the form sends. The default is "on". */
  value?: string
  /** The id of the form, for a switch that is outside its form. */
  form?: string
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** The id of the control. The control also gets aria-describedby and each data attribute. */
  id?: string
  /** The class of the row: the root. */
  className?: string
  'aria-describedby'?: string
  /** The control: the element that takes the focus. */
  ref?: Ref<HTMLElement>
}

export function Switch({
  label,
  help,
  error: newError,
  disabledReason,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  name,
  value,
  form,
  id,
  className,
  ref,
  'aria-describedby': description,
  ...rest
}: SwitchProps) {
  const emit = useMoment('switch')
  const labelId = useId()
  const messageId = useId()
  const row = useRef<HTMLLabelElement>(null)
  const [on, setOn] = useFieldValue(row, { value: checked, defaultValue: defaultChecked, empty: false, onChange: onCheckedChange, form })
  // switch/error: an error that the app changes at the blur waits for the end of the press.
  const error = useSteady(newError)
  const text = disabled && disabledReason ? disabledReason : help
  const problem = disabled ? undefined : error
  // switch/moment: the error emits one moment, in the frame in which it shows.
  useErrorMoment(emit, Boolean(problem))
  return (
    <label ref={row} data-mono="switch" className={cx(switchRow, switchVars, className)}>
      <span className={TEXT}>
        <span id={labelId} className={LABEL}>
          {label}
        </span>
        <ChoiceMessage id={messageId} help={text} error={problem} helpClass={DESCRIPTION} />
      </span>
      <Base.Root
        {...rest}
        ref={ref}
        // Base UI puts its property id on the hidden input. The id of the app is on the control.
        render={id ? <span id={id} /> : undefined}
        name={name}
        value={value}
        form={form}
        checked={on}
        disabled={disabled}
        {...(problem ? { 'aria-invalid': true } : null)}
        aria-labelledby={labelId}
        aria-describedby={describedBy(description, Boolean(problem || text) && messageId)}
        // switch/moment: the moment comes at the change of the state, not at the end of the knob motion.
        onCheckedChange={(next) => {
          emit('toggle', next ? 'on' : 'off')
          setOn(next)
        }}
        className={switchTrack}
      >
        <Base.Thumb className={switchKnob} />
      </Base.Root>
    </label>
  )
}
