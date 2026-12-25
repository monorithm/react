// The look of the Text (contract: ir/contracts/text.json): one class for each size, each weight, and each color of the
// language. A size class sets the font size and the line height together. The component picks one class of each table, thus
// two classes never set the same property.

/** The styles of the type scale (text/scale). The size micro is only for the axes of a chart. */
export type TextVariant = 'display' | 'title-1' | 'title-2' | 'title-3' | 'body-strong' | 'body' | 'small' | 'caption'
/** The styles of a heading: the ones with the strong weight. */
export type HeadingVariant = 'display' | 'title-1' | 'title-2' | 'title-3' | 'body-strong'
/** The text colors of the language (text/color). */
export type TextColor = 'default' | 'strong' | 'secondary' | 'muted' | 'success' | 'warning' | 'danger'
export type TextAlign = 'start' | 'center' | 'end'

/** The part that a heading and a text share. text/lines: a long word goes to the next line. */
export const textBase = 'm-0 min-w-0 wrap-break-word'

/** text/scale: the size and the line height of the density. */
export const textSizes: Record<TextVariant, string> = {
  display: 'text-mono-display',
  'title-1': 'text-mono-title-1',
  'title-2': 'text-mono-title-2',
  'title-3': 'text-mono-title-3',
  'body-strong': 'text-mono-body-strong',
  body: 'text-mono-body',
  small: 'text-mono-small',
  caption: 'text-mono-caption',
}

/** text/weight: the styles that have the strong weight. */
export const strongVariants: ReadonlySet<TextVariant> = new Set<TextVariant>(['display', 'title-1', 'title-2', 'title-3', 'body-strong'])
export const textWeights = { regular: 'font-mono-regular', strong: 'font-mono-strong' } as const

/** text/color: the display size and the titles have the strong text color. */
export const strongColorVariants: ReadonlySet<TextVariant> = new Set<TextVariant>(['display', 'title-1', 'title-2', 'title-3'])
export const textColors: Record<TextColor, string> = {
  default: 'text-mono-fg',
  strong: 'text-mono-fg-strong',
  secondary: 'text-mono-fg-2',
  muted: 'text-mono-fg-muted',
  success: 'text-mono-success-text',
  warning: 'text-mono-warning-text',
  danger: 'text-mono-danger-text',
}

/** text/direction: the start edge follows the direction of the layout. */
export const textAligns: Record<TextAlign, string> = { start: 'text-start', center: 'text-center', end: 'text-end' }

/** text/lines: the component sets --text-lines. The text that does not show stays in the accessibility tree. */
export const textLines = 'line-clamp-(--text-lines)'

/** text/link-sign: when pressed, the opacity of a link. */
export const textLink = 'cursor-pointer rounded-mono-xs underline-offset-(--mono-text-link-underline-offset) active:opacity-(--mono-opacity-link-pressed)'

/** text/link-sign: the accent text color. A link in a bar can have the secondary text color. */
export const textLinkColors = { accent: 'text-mono-accent-text', secondary: 'text-mono-fg-2' } as const

export const textLinkPlaces = {
  // text/link-sign: the underline shows at all times. text/link-target: the link does not change the line height.
  inline: 'underline',
  // text/link-target: the minimum target on each axis. Tailwind puts hover: in @media (hover: hover).
  standalone: 'inline-flex min-h-(--mono-size-target-min) min-w-(--mono-size-target-min) items-center no-underline hover:underline',
} as const
