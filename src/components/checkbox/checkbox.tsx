// The Checkbox of the language (contract: ir/contracts/checkbox.json). Base UI gives the behavior and the
// accessibility. The tokens and the geometry of the contract give the look: each size comes from --mono-checkbox-*.
import { Checkbox as Base } from '@base-ui/react/checkbox'
import { type FocusEvent, type ReactNode, type Ref, useId, useRef } from 'react'
import { checkboxBox, checkboxMark, checkboxNested, checkboxVars } from './checkbox.variants'
import { ChoiceMessage } from '@monorithm/react/lib/choice-message'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { DESCRIPTION, LABEL, LINE, ROW, ROW_INNER, TEXT } from '@monorithm/react/lib/row'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useFieldValue } from '@monorithm/react/hooks/use-field-value'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'

export interface CheckboxProps {
  /** The name of the option. */
  label: ReactNode
  /** Help text under the label. For a parent checkbox, the count: "2 of 3 selected" (checkbox/mixed). */
  help?: ReactNode
  /** The error: how to correct the choice. It replaces the help text (checkbox/error). The app removes it. */
  error?: ReactNode
  /** The cause of the disabled state. It replaces the help text when the checkbox is disabled (checkbox/disabled). */
  disabledReason?: ReactNode
  checked?: boolean
  /** The state at the start and after a reset of the form (checkbox/reset). */
  defaultChecked?: boolean
  /** The mixed state of a parent checkbox: some of its options are on. A press turns it on (checkbox/mixed). */
  mixed?: boolean
  /** An option of a parent checkbox: it starts at the label of the parent (checkbox/nested). Put the options below the parent. */
  nested?: boolean
  /** Called at the change of the state, with the new state. A reset of the form also calls it. */
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  /** Only assistive technology tells it. The browser does not examine the checkbox (checkbox/necessary). */
  required?: boolean
  /** The form sends the value under this name when the checkbox is on (checkbox/form). */
  name?: string
  /** The value that the form sends. The default is "on". */
  value?: string
  /** The id of the form, for a checkbox that is outside its form. */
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

export function Checkbox({
  label,
  help,
  error: newError,
  disabledReason,
  checked,
  defaultChecked,
  mixed,
  nested,
  onCheckedChange,
  disabled,
  required,
  name,
  value,
  form,
  id,
  className,
  ref,
  'aria-describedby': description,
  ...rest
}: CheckboxProps) {
  const emit = useMoment('checkbox')
  const labelId = useId()
  const messageId = useId()
  const row = useRef<HTMLLabelElement>(null)
  const [on, setOn] = useFieldValue(row, {
    value: checked,
    defaultValue: defaultChecked,
    empty: false,
    onChange: onCheckedChange,
    form,
    // checkbox/reset: the state of a parent checkbox comes from its options.
    resets: mixed === undefined,
  })
  // checkbox/error: an error that the app changes at the blur waits for the end of the press.
  const error = useSteady(newError)
  const text = disabled && disabledReason ? disabledReason : help
  const problem = disabled ? undefined : error
  // checkbox/moment: the error emits one moment, in the frame in which it shows.
  useErrorMoment(emit, Boolean(problem))
  return (
    <label ref={row} data-mono="checkbox" className={cx(ROW, checkboxVars, nested && checkboxNested, className)}>
      <span className={cx(ROW_INNER, 'gap-(--mono-checkbox-row-gap)')}>
        <span className={LINE}>
          <Base.Root
            {...rest}
            ref={ref}
            // Base UI puts its property id on the hidden input. The id of the app is on the control.
            render={id ? <span id={id} /> : undefined}
            name={name}
            value={value}
            form={form}
            checked={on}
            indeterminate={mixed}
            disabled={disabled}
            // checkbox/necessary: the property required of Base UI starts the check of the browser.
            aria-required={required || undefined}
            {...(problem ? { 'aria-invalid': true } : null)}
            aria-labelledby={labelId}
            aria-describedby={describedBy(description, Boolean(problem || text) && messageId)}
            // checkbox/moment: the moment comes at the change of the state, not at the end of the mark motion.
            onCheckedChange={(next) => {
              emit('toggle', next ? 'on' : 'off')
              setOn(next)
            }}
            className={checkboxBox}
          >
            <Base.Indicator keepMounted data-part="mark" className={checkboxMark}>
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-full">
                <path
                  d={mixed ? 'M4.5 8h7' : 'M4 8.5 6.75 11 12 5.25'}
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  className="[stroke-width:var(--mono-checkbox-mark-stroke)]"
                />
              </svg>
            </Base.Indicator>
          </Base.Root>
        </span>
        <span className={TEXT}>
          <span id={labelId} className={LABEL}>
            {label}
          </span>
          <ChoiceMessage id={messageId} help={text} error={problem} helpClass={DESCRIPTION} />
        </span>
      </span>
    </label>
  )
}
