// The look of the Accordion (contract: accordion). The tokens give the colors and the text sizes, and --mono-accordion-*
// gives the geometry (components.css).

/** The container: the surface fill, the large radius, and the ring (accordion/look). */
export const accordionContainer = [
  // The header with the focus is above the ring of the container, but not above other parts of the page (isolate).
  'relative isolate w-full min-w-0 rounded-mono-lg bg-mono-surface',
  // The ring is the ::after, on the inner side of the edge. Thus the fill of a header does not cover it, and a press
  // goes through it.
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:content-['']",
  'after:border-solid after:border-(length:--mono-accordion-container-ring) after:border-mono-line',
].join(' ')

/** accordion/look: a line divides two sections. */
export const accordionSection = 'not-first:border-t-(length:--mono-accordion-section-line) not-first:border-solid not-first:border-mono-line-subtle'

/** The header: the full row is the target (accordion/target). One class reads the pressed fill, then the hover fill. */
export const accordionHeader = [
  'flex w-full cursor-pointer items-center text-start outline-none',
  // accordion/density and accordion/wrap: the minimum height of the density. A longer text makes the header higher.
  'min-h-(--mono-size-accordion-header) gap-(--mono-accordion-header-gap)',
  'px-(--mono-accordion-header-padding-inline) py-(--mono-accordion-header-padding-block)',
  // accordion/hover: Tailwind puts hover: in @media (hover: hover). Thus a phone shows only the pressed fill.
  'bg-[color:var(--acc-down,var(--acc-over,transparent))]',
  'hover:[--acc-over:var(--mono-color-role-hover)] active:[--acc-down:var(--mono-color-role-pressed)]',
  // The muted color has only 4.04 to 1 on the pressed fill of the light theme.
  'active:[--acc-summary:var(--mono-color-role-fg-2)]',
  // accordion/hover and accordion/motion-reduced: the fill changes in 150 ms. Reduced motion keeps the change of color.
  'transition-[background-color] duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  // accordion/focus: the ring is on the inner side of the edge, and above the ring of the container.
  'focus-visible:relative focus-visible:z-1 focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width)',
  'focus-visible:outline-mono-ring focus-visible:outline-offset-(--mono-accordion-focus-offset)',
].join(' ')

/** The fill and the focus ring follow the corners of the container (accordion/look, accordion/focus). */
export const accordionHeaderFirst = 'rounded-t-mono-lg'
export const accordionHeaderLast = 'not-data-[panel-open]:rounded-b-mono-lg'

/** The title and the summary. A long text goes to more lines (accordion/header, accordion/wrap). */
export const accordionText = 'flex min-w-0 flex-1 flex-col gap-(--mono-accordion-text-gap) wrap-anywhere'
export const accordionTitle = 'text-mono-accordion-title font-mono-strong text-mono-fg-strong'
export const accordionSummary = 'text-mono-small text-[color:var(--acc-summary,var(--mono-color-role-fg-muted))]'

/** The chevron points down. It turns to point up when the section opens (accordion/header, accordion/motion). */
export const accordionChevron = [
  'size-(--mono-accordion-chevron-size) shrink-0 text-mono-fg-2 [[data-panel-open]>&]:rotate-180',
  // accordion/forced-colors: an icon with a color of its own does not get the color of the system.
  'forced-colors:text-inherit',
  'transition-[rotate] duration-(--mono-duration-base) ease-(--mono-easing-in-out)',
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')

/** The panel: its height changes from 0 to the height of the content, which Base UI measures (accordion/motion). */
export const accordionPanel = [
  // No display class here: a browser that does not know hidden="until-found" hides the panel with display: none.
  'h-(--accordion-panel-height) overflow-hidden [&[data-starting-style],&[data-ending-style]]:h-0',
  'transition-[height] duration-(--mono-duration-base) ease-(--mono-easing-in-out)',
  // accordion/motion-reduced: no animation.
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
  // accordion/focus: the panel does not cut the focus ring of a control at the top of the content.
  'data-[open]:has-[:focus-visible]:overflow-visible',
].join(' ')

/** The content: the prose size and the secondary text color (accordion/look). */
export const accordionContent = [
  'flow-root px-(--mono-accordion-content-padding-inline) pb-(--mono-accordion-content-padding-block-end)',
  'text-mono-prose text-mono-fg-2 wrap-anywhere',
].join(' ')
