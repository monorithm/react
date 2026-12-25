// A section of the Form (contract: form): a group of fields with a title and one line of text.
import { type HTMLAttributes, type ReactNode, type Ref, useId } from 'react'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { formSection, formSectionHeader, formSectionText, formSectionTitle } from './form.variants'

/** The other attributes go to the root. */
export interface FormSectionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children' | 'role'> {
  /** The name of the group, for example "Delivery" (form/section). */
  title: ReactNode
  /** One line of text: why the app needs the data. It is the description of the group. */
  description?: ReactNode
  /** The level of the title in the page. The default is 2. */
  headingLevel?: 2 | 3 | 4 | 5 | 6
  /** The fields of the section. */
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

export function FormSection({ title, description, headingLevel = 2, children, className, 'aria-describedby': about, ref, ...native }: FormSectionProps) {
  const Heading = `h${headingLevel}` as const
  const titleId = useId()
  const textId = useId()
  return (
    <div
      {...native}
      ref={ref}
      data-part="section"
      role="group"
      aria-labelledby={titleId}
      aria-describedby={describedBy(description !== undefined && textId, about)}
      className={cx(formSection, className)}
    >
      <div className={formSectionHeader}>
        <Heading id={titleId} data-part="section-title" className={formSectionTitle}>
          {title}
        </Heading>
        {description === undefined ? null : (
          <p id={textId} data-part="section-text" className={formSectionText}>
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  )
}
