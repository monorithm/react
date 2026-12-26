// The frame of a field with a search list (contract: ir/contracts/combobox.json): the label, the box, and the help text or
// the error. It has the look and the message of a text field. Base UI Field links the label and the message to the input.
import { Field } from '@base-ui/react/field'
import type { ReactNode } from 'react'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { cx } from '@monorithm/react/lib/cx'
import type { ComboboxControlProps, FieldFocus } from './combobox.control'
import { FieldError, FieldHelp } from '../text-field/text-field.message'
import { fieldGroup, fieldLabel, fieldLabelText, fieldOptional } from '../text-field/text-field.variants'
import { comboboxVars } from './combobox.variants'

/** The properties of the frame. Each field with a search list has them. */
export interface ComboboxFieldProps extends ComboboxControlProps {
  /** The name of the field, above the box. The placeholder is not the label. */
  label: ReactNode
  /** An optional field: the label ends with the word optional. A necessary field has no mark. */
  optional?: boolean
  /** The word after the label of an optional field. The default is "(optional)". */
  optionalLabel?: ReactNode
  /** One line of help text below the box. */
  help?: ReactNode
  /**
   * The error. It replaces the help text and tells how to correct the value. Show it after the user moves away. While the user
   * types a date or a phone number, a new error waits for the blur, for Enter, or for the send of the form.
   */
  error?: ReactNode
  /** The cause of the disabled state. It replaces the help text when the field is disabled. */
  disabledReason?: ReactNode
  disabled?: boolean
  /**
   * A necessary field. Assistive technology tells the state. The browser does no check (combobox/required): the app shows
   * the error.
   */
  required?: boolean
  /** The form sends the value under this name. */
  name?: string
  /** The id of the form, for a field that is outside its form. */
  form?: string
  /** The id of the control. */
  id?: string
  /** The classes of the root. The id, the attributes data-*, and aria-describedby go to the control. */
  className?: string
}

interface FrameProps extends ComboboxFieldProps {
  /** The id of the contract: the component gets its geometry from it. */
  mono: string
  /** The local custom properties of the shared look of a field, from the geometry of that contract. */
  vars?: string
  labelId: string
  /** The focus of the field, from useFieldFocus. */
  focus: FieldFocus
  children: ReactNode
}

export function ComboboxFrame(props: FrameProps) {
  const { mono, vars = comboboxVars, labelId, focus, label, optional, optionalLabel = '(optional)', disabled, disabledReason, className, children } = props
  // combobox/error: an error that the app changes at the blur waits for the end of the press.
  const steady = useSteady(props.error)
  // A disabled field shows the cause, not the error (combobox/disabled).
  const error = disabled ? undefined : steady
  const help = disabled && disabledReason ? disabledReason : props.help
  // combobox/moment: one moment error, in the frame in which the error shows.
  useErrorMoment(useMoment(mono), Boolean(error))
  return (
    <Field.Root
      ref={focus.root}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      // combobox/disabled-focus: Enter does not send the form from a disabled field that keeps the focus.
      onKeyDown={(event) => {
        if (focus.held && event.key === 'Enter') event.preventDefault()
      }}
      data-mono={mono}
      disabled={focus.off}
      invalid={Boolean(error)}
      className={cx(fieldGroup, vars, className)}
    >
      <Field.Label id={labelId} data-part="label" className={fieldLabel}>
        <span className={fieldLabelText}>{label}</span>
        {optional ? (
          <>
            {' '}
            <span data-part="optional" className={fieldOptional}>
              {optionalLabel}
            </span>
          </>
        ) : null}
      </Field.Label>
      {children}
      {error ? <FieldError>{error}</FieldError> : help ? <FieldHelp>{help}</FieldHelp> : null}
    </Field.Root>
  )
}
