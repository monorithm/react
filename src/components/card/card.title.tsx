// The title of the Card (contract: ir/contracts/card.json): a heading at the level that the screen sets
// (card/heading-level). In an interactive card, the title is the target: one link or one button with the title as its
// name (card/role, card/name). Its ::after covers the full card (card/one-target).
import { Button as Base } from '@base-ui/react/button'
import { useRender } from '@base-ui/react/use-render'
import { type MouseEvent, type ReactNode, useContext, useRef } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { CardContext, type CardTarget } from './card.context'
import { type CardHeadingLevel, cardShape, cardShapeRadius, cardTarget } from './card.variants'

export interface CardTitleProps {
  level: CardHeadingLevel
  children: ReactNode
  className?: string
}

export function CardTitle({ level, children, className }: CardTitleProps) {
  const { target, loading } = useContext(CardContext)
  const emit = useMoment('card')
  const Heading = `h${level}` as const
  // card/focus-stays: a card that becomes disabled, or that changes from a link to a button, gets a new target element.
  const heading = useRef<HTMLHeadingElement>(null)
  useKeptFocus(heading, () => heading.current?.querySelector<HTMLElement>('[data-part="target"]'))
  let content: ReactNode = children
  if (target?.kind === 'link') {
    content = (
      <TitleLink target={target} onPress={() => emit('press')}>
        {children}
      </TitleLink>
    )
  } else if (target?.kind === 'button') {
    const { onClick } = target
    content = (
      <Base
        data-part="target"
        type="button"
        // card/disabled: the button stays in the focus order. Base UI stops the press.
        disabled={target.disabled}
        focusableWhenDisabled
        aria-describedby={target.describedBy}
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          // card/moment: the click comes at the release on the card, or at Enter or Space.
          emit('press')
          onClick(event)
        }}
        className={cardTarget}
      >
        {children}
      </Base>
    )
  }
  return (
    <Heading ref={heading} data-part="title" className={cx(className, loading && cardShape, loading && cardShapeRadius)}>
      {content}
    </Heading>
  )
}

interface TitleLinkProps {
  target: Extract<CardTarget, { kind: 'link' }>
  onPress: () => void
  children: ReactNode
}

/** The link of the card. Base UI (useRender) gives the render prop for the link of the router. */
function TitleLink({ target, onPress, children }: TitleLinkProps) {
  const { href, render, disabled } = target
  return useRender({
    defaultTagName: 'a',
    // card/disabled: a disabled link has no href and no link of the router, thus it does not open the page, also with a
    // middle click. It stays in the focus order.
    render: disabled ? undefined : render,
    props: {
      ...(disabled ? { role: 'link', tabIndex: 0, 'aria-disabled': true } : href === undefined ? {} : { href }),
      'data-part': 'target',
      'aria-describedby': target.describedBy,
      // card/moment: the click comes at the release on the card, or at Enter.
      onClick: disabled ? undefined : onPress,
      className: cardTarget,
      children,
    },
  })
}
