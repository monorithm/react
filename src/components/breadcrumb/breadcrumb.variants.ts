// The look of the Breadcrumb (contract: ir/contracts/breadcrumb.json). Each size comes from the tokens and from
// --mono-breadcrumb-* (components.css).

/** breadcrumb/long: one line. The levels and the page can become narrow. */
export const list = 'm-0 flex min-w-0 list-none items-center p-0'

/** The item of a level. breadcrumb/long: a level becomes shorter before the current page. */
export const levelItem = 'flex min-w-0 shrink-[9999] items-center'
export const pageItem = 'flex min-w-0 shrink items-center'

const crumb = [
  'flex min-w-0 items-center gap-(--mono-breadcrumb-icon-gap) rounded-mono-sm',
  'px-(--mono-breadcrumb-padding-inline) py-(--mono-breadcrumb-padding-block) text-mono-body',
].join(' ')

/** A link to a level (breadcrumb/hover, breadcrumb/target). Tailwind puts hover: in @media (hover: hover). */
export const level = [
  crumb,
  'min-h-(--mono-size-target-min) cursor-pointer select-none no-underline',
  'text-mono-fg-muted hover:bg-mono-hover hover:text-mono-fg active:bg-mono-pressed',
  'transition-[background-color,color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
].join(' ')

/** The current page: a text (breadcrumb/current). */
export const page = `${crumb} text-mono-fg`

export const icon = 'inline-flex size-(--mono-size-icon) shrink-0 items-center justify-center [&>svg]:size-full'
export const label = 'min-w-0 truncate'
/** breadcrumb/separator: a space of 20 px. */
export const separator = 'w-(--mono-breadcrumb-separator-width) shrink-0 text-center text-mono-body text-mono-fg-faint'
