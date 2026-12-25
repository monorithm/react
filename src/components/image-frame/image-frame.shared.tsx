// The shared photo of the Image frame (image-frame/shared-element): the image on a card and the image on the page that
// the card opens have the same name. In a view transition, the browser moves the one to the place of the other. The app
// starts the transition. The parts of a view transition are below the root element, thus the rules are global, and they
// read the tokens of the root element. React puts one copy of them in the head of the document, and it stays there when
// the app removes the card.
import type { CSSProperties } from 'react'
import type { ImageFrameRadius } from './image-frame.variants'

/**
 * The name for the browser. The name of the app can be an id that CSS does not permit, for example "42", "bag/blue", or
 * "none". Thus the name gets a prefix, and each character that is not a letter, a digit, or a hyphen becomes its code
 * between two underscores. Two different names stay different, and the server and the browser make the same name.
 */
export const sharedName = (name: string): string =>
  `mono-${name.replace(/[^a-zA-Z0-9-]/gu, (character) => `_${character.codePointAt(0)?.toString(16)}_`)}`

/**
 * The style of a frame with a shared photo. The second class tells the radius of the frame. The parts of the transition are
 * below the root element, thus they do not see an attribute of an element around the frame. The frame sees it: below
 * data-motion=reduced, it sets --shared-still, which gives the third class (frameShared).
 */
export const sharedStyle = (name: string, radius: ImageFrameRadius): CSSProperties => ({
  viewTransitionName: sharedName(name),
  viewTransitionClass: `mono-shared mono-shared-${radius} var(--shared-still,)`,
})

/** The old image and the new image of a shared photo. */
const images = (of = 'mono-shared', only = '') => `::view-transition-old(.${of})${only},::view-transition-new(.${of})${only}`

/**
 * Reduced motion: the group has no animation, thus it is at its new place immediately, and the two images fade there. The
 * rule removes only the name of the animation: the images inherit the fill mode of the group, and the old image must not
 * come back after its fade.
 */
const still = (of?: string) => `::view-transition-group(.${of ?? 'mono-shared'}){animation-name:none}${images(of)}{animation-duration:var(--mono-duration-fast)}`

export const SHARED_RULES = [
  // The group moves and changes its size. The two images fade during the same time, with the same curve.
  `::view-transition-group(.mono-shared),${images()}{animation-duration:var(--mono-duration-page);animation-timing-function:var(--mono-easing-in-out)}`,
  // The two frames can have different ratios: each image fills the group and keeps its proportions. The pair cuts the part
  // that is outside, with the radius of the new frame.
  `${images()}{block-size:100%;object-fit:cover}`,
  '::view-transition-image-pair(.mono-shared){overflow:clip}',
  '::view-transition-image-pair(.mono-shared-lg){border-radius:var(--mono-radius-lg)}',
  '::view-transition-image-pair(.mono-shared-md){border-radius:var(--mono-radius-md)}',
  // A photo that is on only one of the two pages, for example on each other card, does not stay above the new page.
  `${images(undefined, ':only-child')}{animation-duration:var(--mono-duration-fast)}`,
  `@media (prefers-reduced-motion:reduce){${still()}}`,
  still('mono-shared-still'),
  // A browser that has view transitions but not their classes uses its own motion. With reduced motion, no group moves.
  '@supports not selector(::view-transition-group(.mono-shared)){@media (prefers-reduced-motion:reduce){::view-transition-group(*){animation-name:none}}:root[data-motion=reduced]::view-transition-group(*){animation-name:none}}',
].join('')

/** The rules of the shared photo. Each frame with a name renders it; React keeps one copy. */
export function SharedMotion() {
  return (
    <style href="mono-shared-photo" precedence="mono">
      {SHARED_RULES}
    </style>
  )
}
