// The look of the locale picker (contract: ir/contracts/locale-picker.json). The input and the options have the look of the
// combobox. Each size comes from --mono-locale-picker-* (components.css).

/** The two columns: the languages, and the region with the preview (locale-picker/layout). */
export const localePicker = [
  'grid min-w-0 items-start gap-x-(--mono-locale-picker-column-gap) gap-y-(--mono-locale-picker-section-gap)',
  'grid-cols-[repeat(auto-fit,minmax(min(100%,var(--mono-locale-picker-column-min-width)),1fr))]',
].join(' ')
export const localeColumn = 'flex min-w-0 flex-col gap-(--mono-locale-picker-section-gap)'

/**
 * The list of the languages: always in view, with a line of 1 px (locale-picker/list). The number of results is a part of its
 * height, and the options take the other part. The options are the options of the combobox: these two properties replace the
 * height of its list.
 */
export const localeList = [
  'relative flex max-h-(--mono-locale-picker-list-height) flex-col overflow-hidden rounded-mono-lg bg-mono-surface',
  'border-(length:--mono-locale-picker-list-line) border-mono-line',
  '[--mono-combobox-list-path-options-height:var(--mono-locale-picker-list-height)] [--mono-combobox-list-target-height:0px]',
].join(' ')
