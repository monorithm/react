// The look of the Breadcrumb (contract: ir/contracts/breadcrumb.json). Each size comes from the tokens and from
// --mono-breadcrumb-* (components.css).

/** breadcrumb/long: one line. The levels and the page can become narrow. */
export const list = 'm-0 flex min-w-0 list-none items-center p-0'

/**
 * breadcrumb/long: each item starts with the width of the start of its name, thus the user always sees where a link goes. It has
 * the first letter also with a text of 200 %. Then the item grows to the width of its full name: first the current page, and
 * after that the levels. A name that is shorter than the start has only its own width. If there is no space for each start, for
 * example with a large text in a small header, each name becomes a little shorter. Nothing goes out of the header.
 */
const item = [
  'flex max-w-max min-w-0 shrink items-center',
  'has-data-[part=icon]:[--breadcrumb-icon:calc(var(--mono-size-icon)+var(--mono-breadcrumb-icon-gap))]',
  '[--breadcrumb-start:calc(var(--breadcrumb-icon,0px)+var(--mono-breadcrumb-level-min-text)+2*var(--mono-breadcrumb-padding-inline))]',
].join(' ')
export const levelItem = `${item} grow basis-[calc(var(--breadcrumb-start)+var(--mono-breadcrumb-separator-width))]`
export const pageItem = `${item} grow-9999 basis-(--breadcrumb-start)`

const crumb = [
  'flex min-w-0 items-center gap-(--mono-breadcrumb-icon-gap) rounded-mono-sm',
  'px-(--mono-breadcrumb-padding-inline) py-(--mono-breadcrumb-padding-block) text-mono-body',
].join(' ')

/** A link or a button of a level (breadcrumb/hover, breadcrumb/target). Tailwind puts hover: in @media (hover: hover). */
export const level = [
  crumb,
  'min-h-(--mono-size-target-min) cursor-pointer select-none border-0 bg-transparent text-start no-underline',
  'text-mono-fg-muted hover:bg-mono-hover hover:text-mono-fg active:bg-mono-pressed active:text-mono-fg',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')

/** The current page: a text (breadcrumb/current). */
export const page = `${crumb} text-mono-fg`

export const icon = 'inline-flex size-(--mono-size-icon) shrink-0 items-center justify-center [&>svg]:size-full'
export const label = 'min-w-0 truncate'
/** breadcrumb/separator: a space of 20 px. */
export const separator = 'w-(--mono-breadcrumb-separator-width) shrink-0 text-center text-mono-body text-mono-fg-faint'
