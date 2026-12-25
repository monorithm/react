// The look of the Document viewer (contract: ir/contracts/document-viewer.json). The tokens and the geometry of the contract
// (--mono-document-viewer-*, components.css) give each value. The viewer has two forms: a dialog in the center of the window
// (mono-tablet:), and the full screen in a window less than 768 px wide (max-mono-tablet:).
//
// A media query cannot read a custom property. Thus the two variants come from the breakpoint token breakpoint.tablet
// (768 px). A test compares it with the geometry narrow.below-width.
import { EDGE } from '@monorithm/react/lib/forced-colors'

/** The layer of a modal surface. The class is on the outer element, thus a menu that opens in the viewer finds its layer. */
export const place = 'fixed inset-0 z-(--mono-layer-dialog) flex items-center justify-center'

/**
 * document-viewer/form: the dialog has 24 px to the edge of the window, or more next to a camera. The full screen stays out
 * of the round corners and of the camera with its padding.
 */
export const viewer = [
  'flex flex-col overflow-hidden text-start text-mono-fg outline-none',
  'mono-tablet:h-[calc(100%-2*var(--mono-document-viewer-dialog-inset))]',
  'mono-tablet:w-[min(var(--mono-document-viewer-dialog-width),calc(100%-2*max(var(--mono-document-viewer-dialog-inset),env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))))]',
  'mono-tablet:rounded-mono-lg mono-tablet:bg-mono-raised mono-tablet:shadow-mono-overlay',
  'max-mono-tablet:size-full max-mono-tablet:bg-mono-bg max-mono-tablet:pr-[env(safe-area-inset-right,0px)] max-mono-tablet:pl-[env(safe-area-inset-left,0px)]',
  // document-viewer/motion: the dialog has a scale and a fade. The full screen, and each form with reduced motion, only fades.
  '[transition-property:opacity,scale] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
  'data-[starting-style]:scale-(--viewer-from) data-[ending-style]:scale-(--viewer-from)',
  '[--viewer-from:var(--viewer-still,var(--mono-scale-dialog-in))] max-mono-tablet:[--viewer-still:1] motion-reduce:[--viewer-still:1] [[data-motion=reduced]_&]:[--viewer-still:1]',
  'duration-[var(--viewer-in,var(--mono-duration-base))] ease-(--mono-easing-out)',
  'data-[ending-style]:duration-[var(--viewer-out,var(--mono-duration-fast))] data-[ending-style]:ease-(--mono-easing-in)',
  'motion-reduce:[--viewer-in:var(--mono-duration-fast)] motion-reduce:[--viewer-out:var(--mono-duration-press)]',
  '[[data-motion=reduced]_&]:[--viewer-in:var(--mono-duration-fast)] [[data-motion=reduced]_&]:[--viewer-out:var(--mono-duration-press)]',
  // document-viewer/forced-colors: the browser removes the shadow and the fills. An edge then shows the viewer and each page.
  EDGE,
].join(' ')

export const header = [
  'flex shrink-0 items-center border-0 border-b-(length:--mono-document-viewer-header-line) border-solid border-mono-line-subtle',
  'mono-tablet:min-h-(--mono-document-viewer-header-height) mono-tablet:gap-(--mono-document-viewer-header-gap)',
  'mono-tablet:ps-(--mono-document-viewer-header-padding-start) mono-tablet:pe-(--mono-document-viewer-header-padding-end)',
  'max-mono-tablet:min-h-[calc(var(--mono-document-viewer-narrow-header-height)+env(safe-area-inset-top,0px))] max-mono-tablet:pt-[env(safe-area-inset-top,0px)]',
  'max-mono-tablet:gap-(--mono-document-viewer-narrow-header-gap) max-mono-tablet:px-(--mono-document-viewer-narrow-header-padding)',
].join(' ')
export const title = 'm-0 min-w-0 flex-1 text-mono-body font-mono-strong text-mono-fg-strong'
/** In the full screen with no action after the title: the distance of the pages to the edge. */
export const titleAtEdge = 'pe-(--mono-document-viewer-narrow-pages-padding)'

const digits = 'font-mono-code text-mono-caption whitespace-nowrap tabular-nums'
export const counter = `${digits} text-mono-fg-muted`
/** document-viewer/zoom-actions: in the full screen, the group shows only when an action has the focus of the keyboard. */
export const zoom = 'flex shrink-0 items-center gap-(--mono-document-viewer-header-gap) max-mono-tablet:not-has-[:focus-visible]:sr-only'
export const percent = `${digits} text-mono-fg-2`

/**
 * The space below the header: the area that scrolls, and the counter of the full screen above it. The focus ring of the area
 * is also above the pages, and on the inner side of the edge, because the viewer cuts its content. A page can have each
 * color, thus the ring has a second line in the color of the surface.
 */
export const body = [
  "relative flex min-h-0 flex-1 flex-col after:pointer-events-none after:absolute after:inset-0 after:content-['']",
  'has-[[data-part=pages]:focus-visible]:after:outline-solid has-[[data-part=pages]:focus-visible]:after:outline-(length:--mono-focus-ring-width)',
  'has-[[data-part=pages]:focus-visible]:after:outline-mono-ring has-[[data-part=pages]:focus-visible]:after:outline-offset-(--mono-document-viewer-focus-offset)',
  'has-[[data-part=pages]:focus-visible]:after:shadow-[inset_0_0_0_calc(2*var(--mono-focus-ring-width))_var(--viewer-ring-ground,var(--mono-color-role-surface))]',
  // The browser removes a shadow with forced colors. The two lines then have the colors of the system.
  'forced-colors:[--viewer-ring-ground:Canvas] forced-colors:after:forced-color-adjust-none forced-colors:has-[[data-part=pages]:focus-visible]:after:outline-[CanvasText]',
].join(' ')
/** The browser scrolls with one finger. A pinch and a double tap go to the zoom (document-viewer.zoom.ts). */
export const area = [
  '@container relative min-h-0 flex-1 overflow-auto overscroll-contain bg-mono-selected [touch-action:pan-x_pan-y]',
  'mono-tablet:[--viewer-pad:var(--mono-document-viewer-pages-padding)] max-mono-tablet:[--viewer-pad:var(--mono-document-viewer-narrow-pages-padding)]',
  // Page Down puts the start of a page at the padding of the area.
  'scroll-p-(--viewer-pad) outline-none',
].join(' ')
/**
 * The pages. The list is as wide as the widest page, thus the area scrolls to each side of a page with zoom. In the full
 * screen, there is space for the counter below the last page.
 */
export const pages = [
  'm-0 flex min-h-full w-max min-w-full list-none flex-col items-center justify-center gap-(--mono-document-viewer-pages-gap) px-(--viewer-pad) pt-(--viewer-pad)',
  'mono-tablet:pb-(--viewer-pad)',
  'max-mono-tablet:pb-[calc(2*var(--mono-document-viewer-narrow-counter-inset)+var(--mono-document-viewer-narrow-counter-height)+env(safe-area-inset-bottom,0px))]',
].join(' ')
/** document-viewer/zoom: at 100 %, the width of the area, and at most 720 px. */
export const page = [
  'group/page relative block w-(--page-width) shrink-0 overflow-clip rounded-(--mono-document-viewer-page-radius) bg-mono-surface text-mono-fg',
  '[--page-width:calc(min(100cqi-2*var(--viewer-pad),var(--mono-document-viewer-page-max-width))*var(--viewer-zoom,1))]',
  // The size of the app, or the portrait ratio, until the page has its image.
  'aspect-[var(--page-ratio,var(--mono-ratio-portrait))] data-[phase=loaded]:aspect-auto',
  EDGE,
].join(' ')
/**
 * document-viewer/pages: a rendered page has the portrait ratio, and it is higher with more content. Safari cuts the content
 * of a box with a ratio, thus the ratio gives the minimum height here.
 */
export const pageRendered = '[--page-ratio:auto] min-h-[calc(var(--page-width)/var(--mono-ratio-portrait))]'
/**
 * A rendered page keeps its layout: it has the width of 100 %, and the zoom makes it larger. The alignment starts here,
 * because Safari gives a list item the alignment of the layout, and the page has the direction of its own text.
 */
export const rendered = 'text-start wrap-anywhere [zoom:var(--viewer-zoom,1)]'
export const image = 'block h-auto w-full transition-opacity duration-(--mono-duration-fast) ease-(--mono-easing-standard) group-data-[phase=loading]/page:opacity-0'

/** The spinner or the text at the center of the area or of a page. */
export const message = [
  'absolute inset-0 flex flex-col items-center justify-center gap-(--mono-document-viewer-message-gap) p-(--viewer-pad) text-center text-mono-small text-mono-fg-2 wrap-anywhere',
  '[--mono-size-icon:var(--mono-document-viewer-message-sign)]',
].join(' ')
export const sign = 'size-(--mono-document-viewer-message-sign)'

/** document-viewer/forced-colors: the counter has the colors of a page, thus an edge and a full fill separate it from the page. */
export const counterEdge = `${EDGE} forced-colors:bg-[Canvas]`
/** The place of the counter in the full screen: the bottom center, above the pages. */
export const counterPlace = [
  'pointer-events-none absolute inset-x-0 flex justify-center',
  'bottom-[calc(var(--mono-document-viewer-narrow-counter-inset)+env(safe-area-inset-bottom,0px))]',
  '[--media-pill-height:var(--mono-document-viewer-narrow-counter-height)] [--media-pill-padding:var(--mono-document-viewer-narrow-counter-padding)]',
].join(' ')
