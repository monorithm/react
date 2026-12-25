// The look of the Image frame (contract: ir/contracts/image-frame.json). The tokens and the geometry of the contract
// (--mono-image-frame-*, components.css) give each value.
import { CONTROL_EDGE } from '@monorithm/react/lib/forced-colors'
import { FOCUS } from '@monorithm/react/lib/row'

export type ImageFrameRatio = 'square' | 'portrait' | 'story' | 'wide'
export type ImageFrameRadius = 'lg' | 'md' | 'none'

/** image-frame/ratio: the width divided by the height. */
export const frameRatios: Record<ImageFrameRatio, string> = {
  square: 'aspect-(--mono-ratio-square)',
  portrait: 'aspect-(--mono-ratio-portrait)',
  story: 'aspect-(--mono-ratio-story)',
  wide: 'aspect-(--mono-ratio-wide)',
}

/** image-frame/radius: large on a card, medium for a thumbnail, none in the full-screen feed. */
export const frameRadii: Record<ImageFrameRadius, string> = {
  lg: 'rounded-mono-lg',
  md: 'rounded-mono-md',
  none: 'rounded-none',
}

/** The frame. image-frame/no-shift: each part in it has no effect on its size, because each part is out of the flow. */
export const frame = [
  // The container query of the message reads the width of the frame (image-frame/failed).
  '@container relative block w-full min-w-0 overflow-hidden',
  // image-frame/loading: the raised color and the ring. An image covers the ring.
  'bg-mono-raised shadow-[inset_0_0_0_var(--mono-image-frame-ring)_var(--mono-color-role-line-subtle)]',
  // image-frame/retry: after a press with the keyboard, the frame shows the focus ring until the image loads.
  FOCUS,
].join(' ')

/** image-frame/forced-colors: the browser removes the fill and the ring. An edge then shows a frame with a message and no image. */
export const frameEmpty = CONTROL_EDGE

/** image-frame/shared-element: a shared photo below data-motion=reduced does not move (image-frame.shared.tsx). */
export const frameShared = '[[data-motion=reduced]_&]:[--shared-still:mono-shared-still]'

/** image-frame/fill: the image fills the frame, keeps its proportions, and has no mirror in right-to-left. */
const fill = 'absolute inset-0 block size-full object-cover'

/** The sharp image. image-frame/thumbnail: it fades in when it is loaded. */
export const frameImage = [
  fill,
  'opacity-0 data-[shown]:opacity-100',
  // Some browsers draw the alternative text while the image loads. The shape of the skeleton shows at that time.
  'text-transparent',
  'transition-opacity duration-(--mono-duration-fast) ease-(--mono-easing-standard)',
  // image-frame/motion: with reduced motion, the image shows with no fade.
  'motion-reduce:transition-none [[data-motion=reduced]_&]:transition-none',
].join(' ')

/**
 * The thumbnail: below the sharp image. It stays until the end of the fade, then it is hidden. Thus it does not show
 * through a sharp image that has a transparent part.
 */
export const frameThumbnail = [
  fill,
  'data-[covered]:invisible transition-[visibility] duration-0 data-[covered]:delay-(--mono-duration-fast)',
  'motion-reduce:data-[covered]:delay-0 [[data-motion=reduced]_&]:data-[covered]:delay-0',
].join(' ')

/** The box of the shape of the skeleton. The radius of the frame cuts it. */
export const frameShape = 'absolute inset-0 grid'

/** The message of a failed image and of the processing: at the center of the frame. */
export const frameMessage = [
  'absolute inset-0 flex flex-col items-center justify-center text-center wrap-anywhere',
  'gap-(--mono-image-frame-message-gap) p-(--mono-image-frame-message-padding)',
  // image-frame/density: the caption size of the density.
  'text-mono-caption text-mono-fg-muted',
].join(' ')

/**
 * The parts of the message that show only in a frame of 144 px or more (image-frame/failed). A container query cannot
 * read a custom property, thus the width is a fixed value. A test compares it with the geometry compact.below-width.
 */
export const frameWide = '@max-[144px]:hidden'
/** The label of the action: in a small frame, only assistive technology reads it. */
export const frameActionLabel = '@max-[144px]:sr-only'
/** The icon of the action: only in a small frame. */
export const frameActionIcon = 'size-(--mono-size-icon) @min-[144px]:hidden'

/** The sign of a failed image: the image icon with a line through it. */
export const frameSign = 'relative block size-(--mono-image-frame-sign-size) @max-[144px]:hidden [&>svg]:absolute [&>svg]:inset-0 [&>svg]:size-full'

/** The spinner of the processing: 20 px in the two densities. The spinner reads the icon size of its context. */
export const frameSpinner = 'inline-flex [--mono-size-icon:var(--mono-image-frame-spinner-size)]'
