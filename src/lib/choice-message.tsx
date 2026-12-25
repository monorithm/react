// The message of a choice: the Checkbox, the Switch, and the Radio group. The error replaces the help text. It has the look
// of the error of a field: the icon before the text, in the danger text color.
import type { ReactNode } from 'react'
import { fieldError, fieldMessageIcon } from '@monorithm/react/components/text-field/text-field.variants'
import { IconError } from '@monorithm/react/icons'
import { cx } from './cx'

export interface ChoiceMessageProps {
  /** The id for aria-describedby. */
  id: string
  help?: ReactNode
  error?: ReactNode
  /** The look of the help text. */
  helpClass: string
  className?: string
}

/**
 * The error, or the help text. The component around it sets the sizes of the icon from its geometry: --field-icon and
 * --field-icon-gap.
 */
export function ChoiceMessage({ id, help, error, helpClass, className }: ChoiceMessageProps) {
  if (error) {
    return (
      <span id={id} data-part="error" className={cx(fieldError, className)}>
        <span aria-hidden="true" className={fieldMessageIcon}>
          <IconError />
        </span>
        <span>{error}</span>
      </span>
    )
  }
  if (help) {
    return (
      <span id={id} data-part="help" className={cx(helpClass, className)}>
        {help}
      </span>
    )
  }
  return null
}
