// The error summary of the Form (contract: form): the number of the fields to correct, and one button for each error. The
// form shows it only after the user sends the form, and gives it the focus.
import { type RefObject, useId } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { IconError } from '@monorithm/react/icons'
import { focusField } from './form.fields'
import type { FormProblem } from './form.problems'
import {
  formError,
  formErrorLabel,
  formErrorText,
  formSummary,
  formSummaryBody,
  formSummaryIcon,
  formSummaryList,
  formSummaryTitle,
} from './form.variants'

interface SummaryProps {
  title: string
  problems: readonly FormProblem[]
  ref: RefObject<HTMLDivElement | null>
}

export function FormSummary({ title, problems, ref }: SummaryProps) {
  const titleId = useId()
  // form/focus-kept: the user can correct a field with autofill while the focus is on its error.
  useKeptFocus(ref, () => ref.current)
  return (
    <div ref={ref} role="group" aria-labelledby={titleId} tabIndex={-1} data-part="summary" className={formSummary}>
      <span aria-hidden="true" data-part="summary-icon" className={formSummaryIcon}>
        <IconError />
      </span>
      <div className={formSummaryBody}>
        <div id={titleId} data-part="summary-title" className={formSummaryTitle}>
          {title}
        </div>
        {/* Safari removes the role of a list with no markers. */}
        <ul role="list" data-part="errors" className={formSummaryList}>
          {problems.map(({ key, field, label, text }) => (
            <li key={key}>
              {field ? (
                // form/focus: with its default setting, Safari goes past a native button with no tabindex.
                <button type="button" tabIndex={0} data-part="error-button" className={formError} onClick={() => focusField(field)}>
                  <span data-part="error-label" className={formErrorLabel}>
                    {label}
                  </span>{' '}
                  <span>{text}</span>
                </button>
              ) : (
                <span data-part="error-text" className={formErrorText}>
                  {text}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
