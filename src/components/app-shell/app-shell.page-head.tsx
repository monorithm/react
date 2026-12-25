// The head of a page in the App shell (contract: ir/contracts/app-shell.json): the title, one line of text, and the
// actions of the page. Put it first in the content.
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { Heading, Text } from '../text'
import { inPhoneBar, pageActions, pageHead, pageTexts } from './app-shell.variants'

/** The other attributes, for example data-testid, go to the root. */
export interface AppShellPageHeadProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  /** The name of the page. It does not show in the phone layout when the app bar has the main heading (app-shell/page-head). */
  title: ReactNode
  /** One line of text: what the page shows. */
  text?: ReactNode
  /** The actions of the page, for example a period and Export. */
  actions?: ReactNode
  /** The level of the title. The default is 1. Use 2 when the main heading is in a different part of the content. */
  headingLevel?: 1 | 2
  className?: string
  ref?: Ref<HTMLDivElement>
}

export function AppShellPageHead({ title, text, actions, headingLevel = 1, className, ref, ...native }: AppShellPageHeadProps) {
  // With only a title, the full head goes away with it. Then no line stays at the top of the content.
  const alone = !text && !actions
  return (
    <div {...native} ref={ref} data-mono="app-shell" data-part="page-head" className={cx(pageHead, alone && inPhoneBar, className)}>
      <div className={pageTexts}>
        <Heading level={headingLevel} variant="title-1" className={alone ? undefined : inPhoneBar}>
          {title}
        </Heading>
        {text ? <Text color="secondary">{text}</Text> : null}
      </div>
      {actions ? (
        <div data-part="page-actions" className={pageActions}>
          {actions}
        </div>
      ) : null}
    </div>
  )
}
