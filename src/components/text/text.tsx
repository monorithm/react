// The Text of the language (contract: ir/contracts/text.json): a paragraph, or a part of a line, in a style of the type
// scale. A title is a Heading (text.heading.tsx), and a link is a TextLink (text.link.tsx).
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import {
  strongColorVariants,
  strongVariants,
  type TextAlign,
  textAligns,
  textBase,
  type TextColor,
  textColors,
  textLines,
  textSizes,
  type TextVariant,
  textWeights,
} from './text.variants'

export interface TextProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'className' | 'color' | 'style'> {
  children: ReactNode
  /** The style of the type scale (text/scale). The default is body. An inline text takes the style of the text around it. */
  variant?: TextVariant
  /** The text color (text/color). The default follows the style. An inline text takes the color of the text around it. */
  color?: TextColor
  /** The strong weight, for one name or one value (text/weight). */
  strong?: boolean
  /** Tabular figures, for a price, a count, or a time (text/numbers). */
  numeric?: boolean
  /** The edge that the lines align with (text/direction). The default is the start edge. */
  align?: TextAlign
  /**
   * The maximum number of lines. A longer text ends with an ellipsis (text/lines). In a flex row, a text with a limit can
   * become very narrow. Give no limit to a price or to a short label, or give it `shrink-0`.
   */
  lines?: number
  /** A part of a line, not a paragraph: a span. */
  inline?: boolean
  /**
   * In a flex row, a grid, and a table, a text is not narrower than its longest word (text/web-row). When the text can
   * contain a very long word, for example an address, let it become narrower:
   * - in a flex row: `min-w-0` on the text, and on each box between the text and the row;
   * - in a grid with one column: `grid-cols-1` on the grid, or `min-w-0` on the text;
   * - in a cell of a table: `wrap-anywhere` on the text.
   *
   * The maximum width of a text is its box. For a label that can be wider, for example below an avatar, give `max-w-none`.
   */
  className?: string
  ref?: Ref<HTMLElement>
}

/** The style that the component gives to the limit of lines. */
export const linesStyle = (lines: number | undefined): CSSProperties | undefined =>
  lines === undefined ? undefined : ({ '--text-lines': lines } as CSSProperties)

export function Text({ children, variant, color, strong, numeric, align, lines, inline = false, className, ref, ...native }: TextProps) {
  const Element = inline ? 'span' : 'p'
  // An inline text with no style of its own takes the size, the weight, and the color of the text around it.
  const style = variant ?? (inline ? undefined : 'body')
  const weight = strong || (style && strongVariants.has(style)) ? 'strong' : style ? 'regular' : undefined
  const paint = color ?? (style ? (strongColorVariants.has(style) ? 'strong' : 'default') : undefined)
  return (
    <Element
      {...native}
      ref={ref as Ref<HTMLParagraphElement & HTMLSpanElement>}
      data-mono="text"
      data-part="text"
      data-variant={style}
      style={linesStyle(lines)}
      className={cx(
        textBase,
        style && textSizes[style],
        weight && textWeights[weight],
        paint && textColors[paint],
        numeric && 'tabular-nums',
        align && textAligns[align],
        lines !== undefined && textLines[inline ? 'inline' : 'block'],
        className,
      )}
    >
      {children}
    </Element>
  )
}
