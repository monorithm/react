// The look of the Gallery (contract: ir/contracts/gallery.json). The tokens and the geometry of the contract
// (--mono-gallery-*, components.css) give each value.
//
// A media query cannot read a custom property. Thus the variant max-mono-tablet comes from the breakpoint token
// breakpoint.tablet (768 px). A test compares it with the geometry narrow.below-width.
import { EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

const REDUCED = 'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none'
/**
 * The part shows when the pointer is on the photo or on the tip of a control, and when a control in it has the focus of the
 * keyboard. A part that does not show takes no press: on a touch screen, the press goes to the photo (gallery/viewer,
 * gallery/zoom).
 */
const onHover = [
  'pointer-events-none opacity-0 transition-opacity duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  'group-hover/photo:pointer-events-auto group-hover/photo:opacity-100 has-[:focus-visible]:pointer-events-auto has-[:focus-visible]:opacity-100',
  'has-[[data-mono-tip=open]]:pointer-events-auto has-[[data-mono-tip=open]]:opacity-100',
  REDUCED,
].join(' ')

export const gallery = 'flex min-w-0 flex-col gap-(--mono-gallery-dots-gap)'
export const layout = 'flex min-w-0 gap-(--mono-gallery-photo-gap)'

/** The sizes of the controls and of the counter, for the parts on media. In touch, a control is 44 px (gallery/target). */
const sizes =
  '[--media-button-size:max(var(--mono-gallery-control-size),var(--mono-size-target-min))] [--media-button-icon:var(--mono-gallery-control-icon)] [--media-pill-height:var(--mono-gallery-counter-height)] [--media-pill-padding:var(--mono-gallery-counter-padding)]'

/** gallery/thumbnails: a column that is not higher than the photo. With many photos, it scrolls. */
export const thumbnails = 'relative w-(--mono-gallery-thumbnail-width) shrink-0 max-mono-tablet:hidden'
/** The padding keeps the rings of the thumbnails in view: the column cuts its content. */
export const thumbnailList =
  'absolute -inset-(--mono-space-1) m-0 flex list-none flex-col gap-(--mono-gallery-thumbnail-gap) overflow-y-auto overscroll-y-contain p-(--mono-space-1) [scrollbar-width:none]'
export const thumbnail = [
  'relative m-0 block w-full shrink-0 cursor-pointer overflow-hidden rounded-mono-md border-0 bg-mono-raised p-0',
  'shadow-[var(--thumbnail-ring,inset_0_0_0_var(--mono-gallery-thumbnail-ring)_var(--mono-color-role-line-subtle))]',
  'aria-[current=true]:[--thumbnail-ring:0_0_0_var(--mono-gallery-thumbnail-selected-ring)_var(--mono-color-role-fg-strong)]',
  // gallery/forced-colors: the browser removes the rings. A border then shows the edge and the current photo.
  'forced-colors:border forced-colors:border-solid forced-colors:border-[ButtonText]',
  'forced-colors:aria-[current=true]:border-(length:--mono-gallery-thumbnail-selected-ring) forced-colors:aria-[current=true]:border-[Highlight]',
  FOCUS,
].join(' ')
export const thumbnailImage = 'absolute inset-0 block size-full object-cover data-[failed]:invisible'

/** The frame of the photo. gallery/swipe: no radius in a narrow window. */
export const frame = [
  'group/photo relative min-w-0 flex-1 overflow-hidden',
  'rounded-[var(--gallery-radius,var(--mono-radius-lg))] max-mono-tablet:[--gallery-radius:0px]',
  // The row has the focus: its ring is on the photo.
  'has-[[data-part=track]:focus-visible]:[--edge-ring:block]',
  // gallery/forced-colors: the frame cuts the corners of an edge that is in it, thus the frame has the edge.
  EDGE,
  sizes,
].join(' ')

/** The row of the photos: one stop for each photo, and one photo for each swipe. */
const row = 'm-0 flex list-none snap-x snap-mandatory overscroll-x-contain p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
export const track = `${row} relative overflow-x-auto overflow-y-hidden outline-none`
export const slide = 'w-full shrink-0 snap-center snap-always cursor-zoom-in'

/** The places of the controls on the photo. */
const middle = `absolute top-1/2 flex -translate-y-1/2 ${onHover}`
export const previous = `${middle} inset-s-(--mono-gallery-control-inset)`
export const next = `${middle} inset-e-(--mono-gallery-control-inset)`
/** In a narrow window, a press on the photo opens the viewer. The action shows only when it has the focus. */
export const expand = [
  'absolute top-(--mono-gallery-control-inset) inset-e-(--mono-gallery-control-inset) flex',
  'max-mono-tablet:not-has-[:focus-visible]:opacity-0 [--media-button-icon:var(--mono-gallery-expand-icon)]',
].join(' ')
/** The counter is at the bottom. In a narrow window, it is at the top. With forced colors, it keeps its colors as the controls do. */
export const counter = [
  'pointer-events-none absolute inset-e-(--mono-gallery-control-inset) forced-colors:forced-color-adjust-none',
  'top-[var(--counter-top,auto)] bottom-[var(--counter-bottom,var(--mono-gallery-control-inset))]',
  'max-mono-tablet:[--counter-top:var(--mono-gallery-control-inset)] max-mono-tablet:[--counter-bottom:auto]',
].join(' ')

/** gallery/dots: in a narrow window only. Assistive technology hears the position, thus the dots are a decoration. */
export const dots = 'flex justify-center gap-(--mono-gallery-dot-gap) mono-tablet:hidden'
export const dot = [
  'h-(--mono-gallery-dot-size) w-[var(--dot-width,var(--mono-gallery-dot-size))] rounded-mono-full bg-[color:var(--dot-fill,var(--mono-color-role-fg-faint))]',
  'data-[current]:[--dot-width:var(--mono-gallery-dot-current-width)] data-[current]:[--dot-fill:var(--mono-color-role-fg-strong)]',
  'forced-colors:bg-[CanvasText] forced-colors:data-[current]:bg-[Highlight]',
  `transition-[width] duration-(--mono-duration-slide) ease-(--mono-easing-out) ${REDUCED}`,
].join(' ')

/** The viewer: the full screen, with the dark theme in each theme. It fades in and out. */
export const viewer = [
  'group/photo fixed inset-0 z-(--mono-layer-dialog) flex flex-col bg-mono-bg text-mono-fg outline-none',
  sizes,
  'transition-opacity duration-[var(--viewer-time,var(--mono-duration-base))] ease-(--mono-easing-out)',
  'data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:[--viewer-time:var(--mono-duration-fast)]',
].join(' ')
/** The bar of the viewer stays out of the camera and of the round corners of a phone. */
export const bar = [
  'flex shrink-0 items-center gap-(--mono-gallery-viewer-bar-gap) p-(--mono-gallery-viewer-bar-gap)',
  'pt-[max(var(--mono-gallery-viewer-bar-gap),env(safe-area-inset-top,0px))]',
].join(' ')
export const barCounter = 'me-auto ps-(--mono-gallery-viewer-bar-gap) font-mono-code text-mono-small text-mono-fg-2 tabular-nums'
/** The row of the photos can have the focus. Its ring is above the photos, and it shows on a light and on a dark photo. */
export const stage = 'relative min-h-0 flex-1 has-[[data-part=viewer-track]:focus-visible]:[--edge-ring:block]'

/**
 * The row of the viewer. The browser scrolls it for a swipe. While a photo has a zoom, each touch and the wheel go to the photo
 * (gallery/zoom), thus the row does not move.
 */
export const viewerTrack = [
  row,
  'relative h-full overflow-x-auto overflow-y-hidden [touch-action:var(--viewer-touch,pan-x)] outline-none select-none',
  'data-[zoomed]:cursor-grab data-[zoomed]:[--viewer-touch:none]',
].join(' ')
export const viewerSlide = 'relative h-full w-full shrink-0 snap-center snap-always overflow-hidden'
/** The photo and its zoom. gallery/motion: a release and an action use spring-sheet, and a gesture has no motion. */
export const viewerPhoto = [
  'absolute inset-0 block will-change-[translate,scale]',
  '[transition-property:var(--photo-motion,translate,scale)] duration-(--mono-spring-sheet-duration) ease-(--mono-spring-sheet)',
  'data-[held]:[--photo-motion:none] motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')
/** gallery/viewer: the complete photo, with no crop. */
export const viewerImage = 'absolute inset-0 block size-full object-contain'
export const viewerMessage = 'absolute inset-0 flex flex-col items-center justify-center gap-(--mono-gallery-photo-gap) text-mono-small text-mono-fg-2'
