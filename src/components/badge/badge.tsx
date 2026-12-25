// The Badge of the language (contract: ir/contracts/badge.json): the status of an item in one or two words. It is a text,
// not a control. The tokens and the geometry of the contract give the look (badge.variants.ts, components.css).
import type { ReactNode, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { badge, badgeDot, badgeLabel, badgeVariants, type BadgeVariant } from './badge.variants'

export interface BadgeProps {
  /** The status in one or two words, for example "Paid" (badge/label). */
  children: ReactNode
  /** The signal of the status (badge/variant). The default is neutral. */
  variant?: BadgeVariant
  /** A dot at the start side of the label. Use it only in tables and lists (badge/dot-use). */
  dot?: boolean
  id?: string
  className?: string
  ref?: Ref<HTMLSpanElement>
}

export function Badge({ children, variant = 'neutral', dot = false, id, className, ref }: BadgeProps) {
  return (
    <span ref={ref} id={id} data-mono="badge" data-variant={variant} className={cx(badge, badgeVariants[variant], className)}>
      {/* badge/dot: assistive technology does not read the dot. badge/direction: the flex row mirrors with the direction. */}
      {dot ? <span aria-hidden="true" data-part="dot" className={badgeDot} /> : null}
      <span data-part="label" className={badgeLabel}>
        {children}
      </span>
    </span>
  )
}
