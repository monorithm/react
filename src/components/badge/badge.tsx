// The Badge of the language (contract: ir/contracts/badge.json): the status of an item in one or two words. It is a text,
// not a control. The tokens and the geometry of the contract give the look (badge.variants.ts, components.css).
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { badge, badgeDot, badgeLabel, badgeOutline, type BadgeTone, badgeTones } from './badge.variants'

/** The look of a badge. An outline badge has no signal, thus it takes no tone. */
export type BadgeLook =
  | {
      /** soft (the default) or outline. */
      variant?: 'soft'
      /** The signal of the status (badge/variant). The default is neutral. */
      tone?: BadgeTone
    }
  | { variant: 'outline'; tone?: never }

/** The other attributes, for example data-testid, go to the root. */
export type BadgeProps = BadgeLook & BadgeOwnProps

interface BadgeOwnProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The status in one or two words, for example "Paid" (badge/label). */
  children: ReactNode
  /** A dot at the start side of the label. Use it only in tables and lists (badge/dot-use). */
  dot?: boolean
  className?: string
  ref?: Ref<HTMLSpanElement>
}

export function Badge({ children, variant = 'soft', tone = 'neutral', dot = false, className, ref, ...native }: BadgeProps) {
  const outline = variant === 'outline'
  return (
    <span
      {...native}
      ref={ref}
      data-mono="badge"
      data-variant={variant}
      data-tone={outline ? undefined : tone}
      className={cx(badge, outline ? badgeOutline : badgeTones[tone], className)}
    >
      {/* badge/dot: assistive technology does not read the dot. badge/direction: the flex row mirrors with the direction. */}
      {dot ? <span aria-hidden="true" data-part="dot" className={badgeDot} /> : null}
      {/* badge/direction: bdi keeps the direction of the script. Thus the ellipsis is at the end of the text. */}
      <bdi data-part="label" className={badgeLabel}>
        {children}
      </bdi>
    </span>
  )
}
