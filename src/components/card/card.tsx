// The Card of the language (contract: ir/contracts/card.json): a surface that holds the content of one item. The tokens
// and the geometry of the contract give the look (card.variants.ts, components.css).
// An interactive card is one link (href or render) or one button (onClick). Its title is the target, and the ::after of the
// target covers the full card (card/one-target). A control in the card stays a separate target above it, with its focus
// stop after the focus stop of the card (card/nested-control). Thus an interactive card needs a title: a CardHeader or
// a CardStat. Put each control after the title in the DOM.
import { type HTMLAttributes, type MouseEvent, type ReactElement, type ReactNode, type Ref, useId, useMemo } from 'react'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { CardContext, type CardTarget } from './card.context'
import { cardBase, cardInteractive, cardPaddings, cardShimmerKeyframes, type CardSize, type CardVariant } from './card.variants'

/**
 * The other attributes, for example data-testid, go to the root. The description (aria-describedby) of an interactive card
 * goes to its link or its button, because assistive technology reads it there. A press on the card calls onClick, and
 * the root is never a stop of the focus (card/static).
 */
interface CommonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onClick' | 'tabIndex'> {
  /** basic (the default), stat, chart, or content. */
  variant?: CardVariant
  /** md: a padding of 16 px (the default). lg: a padding of 20 px (card/padding). */
  size?: CardSize
  /** The card shows a skeleton with the layout of its parts. The size of the card does not change (card/loading). */
  loading?: boolean
  /** The parts: CardMedia, CardHeader, CardStat, CardBody, CardChart, and CardFooter. */
  children: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
}

/** A static card: no focus stop, no hover state, no pressed state, and no disabled state (card/static). */
type StaticProps = { href?: undefined; render?: undefined; onClick?: undefined; disabled?: never; disabledReason?: never }

interface InteractiveProps {
  /** The card does not start its action. It stays in the focus order (card/disabled). */
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology (card/disabled). Also show the cause on the screen. */
  disabledReason?: string
}

/** A card that opens a page is a link (card/link-or-button). */
type LinkProps = InteractiveProps & { onClick?: never } & (
    | { href: string; render?: ReactElement }
    /** The link of the router, for example `<NextLink href="/orders/12" />`. A disabled card does not use it. */
    | { href?: string; render: ReactElement }
  )

/** A card that starts an action on the same screen is a button (card/link-or-button). The moment press comes first. */
type ButtonProps = InteractiveProps & { onClick: (event: MouseEvent<HTMLButtonElement>) => void; href?: never; render?: never }

export type CardProps = CommonProps & (StaticProps | LinkProps | ButtonProps)

export function Card(props: CardProps) {
  const {
    variant = 'basic',
    size = 'md',
    loading = false,
    children,
    className,
    ref,
    href,
    render,
    onClick,
    disabled: disabledProp,
    disabledReason,
    'aria-describedby': describedByProp,
    ...native
  } = props
  const reasonId = useId()
  const link = href !== undefined || render !== undefined
  const interactive = link || onClick !== undefined
  const disabled = interactive && disabledProp === true
  const reason = disabled && disabledReason ? reasonId : undefined
  const description = describedBy(describedByProp, reason)
  const context = useMemo(() => {
    let target: CardTarget | null = null
    if (link) target = { kind: 'link', href, render, disabled, describedBy: description }
    else if (onClick !== undefined) target = { kind: 'button', onClick, disabled, describedBy: description }
    return { target, loading }
  }, [link, href, render, onClick, disabled, description, loading])
  return (
    <div
      {...native}
      ref={ref}
      aria-describedby={interactive ? undefined : describedByProp}
      data-mono="card"
      data-variant={variant}
      data-size={size}
      data-interactive={context.target?.kind}
      data-disabled={disabled || undefined}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      className={cx(cardBase, cardPaddings[size], interactive && cardInteractive, className)}
    >
      <CardContext.Provider value={context}>{children}</CardContext.Provider>
      {reason ? (
        <span id={reasonId} hidden>
          {disabledReason}
        </span>
      ) : null}
      {/* card/loading: the keyframes of the shimmer. React puts one copy in the head of the document. */}
      {loading ? (
        <style href="mono-card-shimmer" precedence="mono">
          {cardShimmerKeyframes}
        </style>
      ) : null}
    </div>
  )
}
