// The Heading of the language (contract: ir/contracts/text.json): the title of a screen or of a section.
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { linesStyle } from './text'
import { type HeadingVariant, strongColorVariants, type TextAlign, textAligns, textBase, textColors, textLines, textSizes, textWeights } from './text.variants'

export interface HeadingProps extends Omit<HTMLAttributes<HTMLHeadingElement>, 'children' | 'className' | 'color' | 'style'> {
  children: ReactNode
  /** The place in the structure of the page: 1 for the title of the screen, 2 for a section (text/heading). */
  level: 1 | 2 | 3 | 4 | 5 | 6
  /** The style of the type scale. The default is title-1 for the level 1, and title-3 for the other levels. */
  variant?: HeadingVariant
  /** The edge that the lines align with (text/direction). The default is the start edge. */
  align?: TextAlign
  /** The maximum number of lines. A longer title ends with an ellipsis (text/lines). */
  lines?: number
  /**
   * In a flex row, a grid, and a table, a title is not narrower than its longest word (text/web-row). `min-w-0` permits it.
   * A grid with one column needs `grid-cols-1`. See the className of `Text`.
   */
  className?: string
  /** For the focus after a change of the screen: give also `tabIndex={-1}` (text/focus). */
  ref?: Ref<HTMLHeadingElement>
}

export function Heading({ children, level, variant = level === 1 ? 'title-1' : 'title-3', align, lines, className, ref, ...native }: HeadingProps) {
  const Element = `h${level}` as const
  return (
    <Element
      {...native}
      ref={ref}
      data-mono="text"
      data-part="heading"
      data-variant={variant}
      style={linesStyle(lines)}
      className={cx(
        textBase,
        // text/focus: a heading that gets the focus from the app (tabIndex -1) shows no ring.
        'outline-none',
        textSizes[variant],
        textWeights.strong,
        textColors[strongColorVariants.has(variant) ? 'strong' : 'default'],
        align && textAligns[align],
        lines !== undefined && textLines.block,
        className,
      )}
    >
      {children}
    </Element>
  )
}
