// The look of a formatted text (contract: ir/contracts/prose.json). The classes are on the container, and they style the
// elements in it. Thus the saved text of a user, a text that the app writes, and the rich text editor have one look. Each
// size comes from the tokens and from --mono-prose-* (components.css): the element with these classes also has the
// attribute data-mono="prose".

/**
 * The class names for an editor that has no element for a part of the text. The styles below apply to the element or to
 * the class. The names have no look of their own.
 */
export const proseParts = {
  bold: 'mono-prose-bold',
  italic: 'mono-prose-italic',
  strike: 'mono-prose-strike',
  codeBlock: 'mono-prose-code-block',
  /** An item that has only a list of the second level: it shows no bullet, and it adds no gap. */
  nested: 'mono-prose-nested',
} as const

/**
 * prose/list: the space for the numbers of a list, for the custom property --prose-number-space of the ol. The indent has
 * sufficient space for one digit in each font. Longer numbers get the width of their digits, the point, and the gap.
 */
export function numberSpace(start: number, count: number): string | undefined {
  const digits = String(start + count - 1).length
  return digits > 1 ? `${digits + 1}ch` : undefined
}

export const prose = [
  // prose/size, prose/wrap: the text.
  'min-w-0 text-start text-mono-prose font-mono-regular text-mono-fg [overflow-wrap:anywhere]',
  // prose/gap: between two blocks, and between two items.
  '[&>*+*]:mt-(--mono-space-prose-gap)',
  '[&_li+li]:mt-(--mono-space-1) [&_li>:is(ul,ol)]:mt-[var(--prose-sub-gap,var(--mono-space-1))]',
  // prose/list: a filled bullet, and an open circle in a list of the second level.
  '[&_:is(ul,ol)]:ps-[max(var(--mono-space-prose-indent),var(--prose-number-space,0px))] [&_ol]:list-decimal [&_li]:[--prose-number-space:0px]',
  // A list of the app has no number of digits: with ten items, it has the space for two, and with a hundred, for three.
  '[&_ol:has(>:nth-child(10))]:[--prose-number-space:3ch] [&_ol:has(>:nth-child(100))]:[--prose-number-space:4ch]',
  '[&_ul]:[list-style-type:var(--prose-bullet,disc)] [&_li]:[--prose-bullet:circle]',
  '[&_li]:marker:text-mono-fg-muted [&_li]:marker:font-mono-regular [&_li]:marker:tabular-nums',
  '[&_.mono-prose-nested]:list-none [&_.mono-prose-nested]:[--prose-sub-gap:0px]',
  // prose/quote.
  '[&_blockquote]:border-s-(length:--mono-prose-quote-rule) [&_blockquote]:border-mono-line-strong',
  '[&_blockquote]:ps-(--mono-prose-quote-padding) [&_blockquote]:text-mono-fg-2',
  // prose/code: the lines do not wrap, and the block scrolls. On paper, nothing can scroll, thus the lines wrap.
  '[&_:is(pre,.mono-prose-code-block)]:relative [&_:is(pre,.mono-prose-code-block)]:block [&_:is(pre,.mono-prose-code-block)]:overflow-x-auto [&_:is(pre,.mono-prose-code-block)]:overscroll-x-contain',
  '[&_:is(pre,.mono-prose-code-block)]:whitespace-pre [&_:is(pre,.mono-prose-code-block)]:[overflow-wrap:normal]',
  'print:[&_:is(pre,.mono-prose-code-block)]:whitespace-pre-wrap print:[&_:is(pre,.mono-prose-code-block)]:[overflow-wrap:anywhere]',
  '[&_:is(pre,.mono-prose-code-block)]:rounded-mono-md [&_:is(pre,.mono-prose-code-block)]:bg-mono-selected',
  '[&_:is(pre,.mono-prose-code-block)]:px-(--mono-prose-code-padding-inline) [&_:is(pre,.mono-prose-code-block)]:py-(--mono-prose-code-padding-block)',
  '[&_:is(pre,.mono-prose-code-block)]:font-mono-code [&_:is(pre,.mono-prose-code-block)]:text-mono-code',
  '[&_pre_code]:[font:inherit]',
  // prose/forced-colors: the browser removes the fill of the block. An outline then shows its edge, and the focus ring takes its place.
  'forced-colors:[&_:is(pre,.mono-prose-code-block):not(:focus-visible)]:outline-solid forced-colors:[&_:is(pre,.mono-prose-code-block):not(:focus-visible)]:outline-1',
  'forced-colors:[&_:is(pre,.mono-prose-code-block):not(:focus-visible)]:-outline-offset-1 forced-colors:[&_:is(pre,.mono-prose-code-block):not(:focus-visible)]:outline-[CanvasText]',
  // prose/inline-code: each code element that is not a code block and is not in one.
  '[&_code:not(pre_*,.mono-prose-code-block)]:rounded-mono-xs [&_code:not(pre_*,.mono-prose-code-block)]:bg-mono-selected',
  '[&_code:not(pre_*,.mono-prose-code-block)]:px-(--mono-prose-inline-code-padding-inline) [&_code:not(pre_*,.mono-prose-code-block)]:py-(--mono-prose-inline-code-padding-block)',
  '[&_code:not(pre_*,.mono-prose-code-block)]:font-mono-code [&_code:not(pre_*,.mono-prose-code-block)]:text-(length:--mono-prose-inline-code-size)',
  '[&_code:not(pre_*,.mono-prose-code-block)]:tracking-(--mono-letter-spacing-code)',
  // The line has the height of the text. If not, the font of the code makes it 1 px higher.
  '[&_code:not(pre_*,.mono-prose-code-block)]:leading-none [&_code:not(pre_*,.mono-prose-code-block)]:[box-decoration-break:clone]',
  // prose/bold and the other text formats. prose/italic: tokens.css has a stronger rule for a script with no italic form.
  '[&_:is(strong,b,.mono-prose-bold)]:font-mono-bold',
  '[&_:is(em,i,.mono-prose-italic)]:italic',
  '[&_:is(s,del,.mono-prose-strike)]:line-through',
].join(' ')
