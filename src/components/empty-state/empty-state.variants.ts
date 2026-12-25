// The look of the Empty state (contract: ir/contracts/empty-state.json). Each size comes from the tokens and from
// --mono-empty-state-* (components.css).

/** The area: one column at the center (empty-state/layout). */
export const emptyState = [
  'flex w-full flex-col items-center justify-center gap-(--mono-empty-state-gap) text-center',
  'px-(--mono-empty-state-padding-inline) py-(--mono-empty-state-padding-block)',
].join(' ')

/** empty-state/icon: a round fill of 48 px with an icon of 22 px at its center. */
export const emptyMark = [
  'inline-flex size-(--mono-empty-state-mark-size) shrink-0 items-center justify-center rounded-mono-full bg-mono-selected text-mono-fg-2',
  '[&>svg]:size-(--mono-empty-state-icon-size)',
].join(' ')

export const emptyTexts = 'flex w-full max-w-(--mono-empty-state-text-max-width) flex-col gap-(--mono-empty-state-text-gap) wrap-anywhere'
/** empty-state/style */
export const emptyTitle = 'm-0 text-mono-title-3 font-mono-strong text-mono-fg-strong'
/** The text can have two lines or more: its lines have more space than the lines of a label. */
export const emptyText = 'm-0 text-mono-small leading-(--mono-empty-state-text-line-height) text-mono-fg-2'
