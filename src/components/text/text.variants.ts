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

/**
 * text/lines: a text is not wider than its box, also in a column with items-start and in a row that wraps, and a word that is
 * longer than its line continues on the next line. A class with :where() is the weakest one: an app can give a different
 * maximum width, or a different rule for the words.
 */
const textWrap = '[:where(&)]:max-w-full [:where(&)]:wrap-break-word'

/**
 * The part that a heading and a text share. text/web-row: it has no min-width of 0 and no overflow-wrap of anywhere. With
 * one of the two, a row or a table divides short words and prices when its width is not sufficient.
 */
export const textBase = `m-0 ${textWrap}`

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

/**
 * text/lines: a press on a control below the text takes the focus away from the link. The lines go back after the release:
 * else the control moves away from the pointer during the press, and the press does nothing. While a pointer is down, the
 * delay of a transition keeps the lines. The delay is only for a text with a control in it: the app can change or hide each
 * other text during a press.
 */
const holdLines = [
  '[:where(&)]:transition-none',
  '[html:active_&:has(:any-link,button,input,select,textarea,summary,iframe,audio,video,[contenteditable],[tabindex])]:[transition:display_0s_9999s_allow-discrete,-webkit-line-clamp_0s_9999s_allow-discrete]',
].join(' ')

/**
 * text/lines: the component sets --text-lines. The text that does not show stays in the accessibility tree. While a link in
 * the text has the keyboard focus, all the lines show: the link can be in a line that does not show, and the edge of the
 * text cuts the focus ring. The class for the focus is the stronger one. Thus a class of the app can hide the text.
 *
 * With min-w-0, a row keeps its width when all the lines show. With h-fit, a row that is higher than the text does not
 * stretch it: else the lines after the limit show in the free space.
 */
export const textLines = {
  block: `[:where(&)]:h-fit [:where(&)]:min-w-0 line-clamp-(--text-lines) has-[:focus-visible]:line-clamp-none ${holdLines}`,
  // A part of a line stays in its line.
  inline: `[:where(&)]:min-w-0 [display:-webkit-inline-box] overflow-clip align-baseline [-webkit-box-orient:vertical] [-webkit-line-clamp:var(--text-lines)] has-[:focus-visible]:inline has-[:focus-visible]:overflow-visible ${holdLines}`,
} as const

/** text/link-sign: when pressed, the opacity of a link. text/lines: an address can be longer than its line. */
export const textLink = `cursor-pointer rounded-mono-xs ${textWrap} underline-offset-(--mono-text-link-underline-offset) active:opacity-(--mono-opacity-link-pressed)`

/**
 * With the opacity of a press, the color of a link has a low contrast. Thus a pressed link has the strong text color. The color is in a
 * property of the link: a color class of the app stays, and a link with its own data-theme has the strong color of that theme.
 */
const linkColor = 'text-(color:--text-link) active:[--text-link:var(--mono-color-role-fg-strong)]'
/** text/link-sign: the accent text color. A link in a bar can have the secondary text color. */
export const textLinkColors = {
  accent: `[--text-link:var(--mono-color-role-accent-text)] ${linkColor}`,
  secondary: `[--text-link:var(--mono-color-role-fg-2)] ${linkColor}`,
} as const

export const textLinkPlaces = {
  // text/link-sign: the underline shows at all times. text/link-target: the link does not change the line height.
  inline: 'underline',
  // text/link-target: the minimum height of the target. Tailwind puts hover: in @media (hover: hover).
  standalone: 'inline-flex min-h-(--mono-size-target-min) items-center no-underline hover:underline',
} as const
/**
 * The words of a standalone link, in one box: else each part is an item of the flex box, and the spaces between the parts go
 * away. text/link-target: the box has the minimum width of the target. Thus the link itself has no min-width, and a row
 * does not divide a word of it (text/web-row). An icon stays in the line of the words, at the center of the letters.
 */
export const textLinkWords = 'min-w-(--mono-size-target-min) [:where(&_svg)]:inline [:where(&_svg)]:align-[-0.125em]'
