// The frame of a field with a search list (contract: ir/contracts/combobox.json): the label, the box, and the help text or
// the error. It has the look and the message of a text field. Base UI Field links the label and the message to the input.
import { Field } from '@base-ui/react/field'
import type { ReactNode } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { FieldError, FieldHelp } from '../text-field/text-field.message'
import { fieldGroup, fieldLabel, fieldLabelText, fieldOptional } from '../text-field/text-field.variants'
import { comboboxVars } from './combobox.variants'

/** The properties of the frame. Each field with a search list has them. */
export interface ComboboxFieldProps {
  /** The name of the field, above the box. The placeholder is not the label. */
  label: ReactNode
  /** An optional field: the label ends with the word optional. A necessary field has no mark. */
  optional?: boolean
  /** The word after the label of an optional field. The default is "(optional)". */
  optionalLabel?: ReactNode
  /** One line of help text below the box. */
  help?: ReactNode
  /** The error. It replaces the help text and tells how to correct the value. Show it after the user moves away. */
  error?: ReactNode
  /** The cause of the disabled state. It replaces the help text when the field is disabled. */
  disabledReason?: ReactNode
  disabled?: boolean
  required?: boolean
  /** The form sends the value under this name. */
  name?: string
  form?: string
  id?: string
  className?: string
}

interface FrameProps extends ComboboxFieldProps {
  /** The id of the contract: the component gets its geometry from it. */
  mono: string
  /** The local custom properties of the shared look of a field, from the geometry of that contract. */
  vars?: string
  labelId: string
  children: ReactNode
}

export function ComboboxFrame(props: FrameProps) {
  const { mono, vars = comboboxVars, labelId, label, optional, optionalLabel = '(optional)', error, disabled, disabledReason, className, children } = props
  const help = disabled && disabledReason ? disabledReason : props.help
  return (
    <Field.Root data-mono={mono} disabled={disabled} invalid={Boolean(error)} className={cx(fieldGroup, vars, className)}>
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
