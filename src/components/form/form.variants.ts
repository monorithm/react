// The look of the Form (contract: form). The fields and the action bar have their own look. The tokens and the geometry
// --mono-form-* (components.css) give each value.
import { FOCUS } from '@monorithm/react/lib/row'

/** form/column: one column with the maximum width of a form. The gap of the density is between two fields. */
export const formRoot = 'flex w-full max-w-(--mono-size-form-max-width) flex-col gap-(--mono-space-field-gap)'
export const formFields = 'flex min-w-0 flex-col gap-(--mono-space-field-gap)'

/** form/section-look: two sections are 32 px apart. The gap of the column is a part of this distance. */
export const formSection = `${formFields} not-first:mt-[calc(var(--mono-space-8)-var(--mono-space-field-gap))]`
/** The title and the line of text, 6 px apart. */
export const formSectionHeader = 'flex flex-col gap-(--mono-form-text-gap) wrap-anywhere'
export const formSectionTitle = 'm-0 text-mono-title-3 font-mono-strong text-mono-fg-strong'
export const formSectionText = 'm-0 text-mono-small text-mono-fg-muted'

/** form/actions: the line above the actions. The bar at the bottom edge has its own line (action-bar/bottom). */
export const formActions = 'border-t-(length:--mono-form-actions-line-width) border-mono-line-subtle pt-(--mono-form-actions-padding)'
/** form/actions-phone: when the form is higher than its fields, the free space is above the actions. */
export const formActionsPhone = 'mt-auto'

/** form/summary-look: the area of the summary. */
export const formSummary = [
  'flex items-start gap-(--mono-form-summary-icon-gap) rounded-mono-lg bg-mono-danger-soft',
  'px-(--mono-form-summary-padding-inline) py-(--mono-form-summary-padding-block)',
  // form/summary: a bar at the top edge of the page does not cover the summary when the page goes to it.
  'scroll-mt-(--mono-form-summary-scroll-margin)',
  // form/motion: the opacity only. Reduced motion sets the time to zero (form/motion-reduced).
  'transition-opacity duration-[var(--form-fade,var(--mono-duration-fast))] ease-(--mono-easing-standard) starting:opacity-0',
  'motion-reduce:[--form-fade:0s] [[data-motion=reduced]_&]:[--form-fade:0s]',
  FOCUS,
].join(' ')

/** The icon, on the center of the first line of the title. */
export const formSummaryIcon = 'flex h-lh shrink-0 items-center text-mono-body text-mono-danger-text [&>svg]:size-(--mono-size-icon)'
export const formSummaryBody = 'min-w-0 flex-1 wrap-anywhere'
export const formSummaryTitle = [
  'text-mono-body font-mono-strong text-mono-fg-strong',
  // The page can go to the title only: the full edge of the summary is in view.
  'scroll-mt-[calc(var(--mono-form-summary-scroll-margin)+var(--mono-form-summary-padding-block))]',
].join(' ')
export const formSummaryList = 'm-0 list-none p-0 text-mono-small text-mono-fg-2'

/**
 * form/summary-target: the full row of the error is the target. The padding makes one line as high as the minimum target of
 * the density. Thus two errors stay apart also when a text has more than one line.
 */
const row = 'block min-h-(--mono-size-target-min) py-[calc((var(--mono-size-target-min)-1lh)/2)]'
export const formError = [
  `group/error w-full cursor-pointer rounded-mono-sm border-0 bg-transparent px-0 text-start ${row}`,
  // With this opacity, the second text color has a low contrast on the fill of the summary.
  '[-webkit-tap-highlight-color:transparent] active:opacity-(--mono-opacity-link-pressed) active:text-mono-fg-strong',
  FOCUS,
].join(' ')
/** An error with no field: the same height, and no action. */
export const formErrorText = row
/** The label of the field: it has the look of a link. Tailwind puts hover: in @media (hover: hover). */
export const formErrorLabel = [
  'font-mono-strong text-mono-fg-strong underline underline-offset-3',
  'decoration-(--form-line,var(--mono-color-role-fg-muted)) group-hover/error:[--form-line:var(--mono-color-role-fg-strong)]',
].join(' ')
