// The message of a field (contract: ir/contracts/text-field.json): the help text, the warning, or the error, below the
// box. Base UI makes each one the description of the input: assistive technology reads it as a part of the input
// (text-field/help, text-field/error-link). The Select and the Code entry can use these parts in a Base UI Field.
import { Field } from '@base-ui/react/field'
import type { ReactNode } from 'react'
import { IconError, IconWarning } from '@monorithm/react/icons'
import { fieldError, fieldHelp, fieldMessageIcon, fieldWarning } from './text-field.variants'

/** The help text: one line below the box, and the description of the input (text-field/help). */
export function FieldHelp({ children }: { children: ReactNode }) {
  return (
    <Field.Description data-part="help" className={fieldHelp}>
      {children}
    </Field.Description>
  )
}

/**
 * The warning: it replaces the help text, with the warning icon. It is the description of the input, and the value stays
 * valid (text-field/warning-sign).
 */
export function FieldWarning({ children }: { children: ReactNode }) {
  return (
    <Field.Description data-part="warning" className={fieldWarning}>
      <span data-part="warning-icon" className={fieldMessageIcon}>
        <IconWarning />
      </span>
      <span>{children}</span>
    </Field.Description>
  )
}

/**
 * The error: it replaces the help text, with the error icon before the text (text-field/error-sign). It is the
 * description of the input. Render it only when the error shows: the component sets the time (text-field/error-timing).
 */
export function FieldError({ children }: { children: ReactNode }) {
  return (
    <Field.Error match data-part="error" className={fieldError}>
      <span data-part="error-icon" className={fieldMessageIcon}>
        <IconError />
      </span>
      <span>{children}</span>
    </Field.Error>
  )
}
