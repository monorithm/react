// The look of the Feed video (contract: ir/contracts/feed-video.json). The tokens and the geometry of the contract
// (--mono-feed-video-*, components.css) give each value. Below 768 px, the actions are on the picture. From 768 px, the
// picture is a column at the center, and the actions are next to it (feed-video/layout).
import { EDGE } from '@monorithm/react/lib/forced-colors'
import type { ImageFrameRatio } from '../image-frame/image-frame.variants'

/** The list of the posts. feed-video/feed: a scroll stops at a post. */
export const feed = [
  'relative h-full snap-y snap-mandatory overflow-x-hidden overflow-y-auto overscroll-contain outline-none',
  '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  // The ring is in the edge, because the feed goes to the edges of the screen.
  'focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-ring focus-visible:-outline-offset-(--mono-focus-ring-width)',
].join(' ')

export const post = [
  'group/post relative flex w-full min-w-0 justify-center text-start',
  '[--media-center-size:var(--mono-feed-video-center-size)] [--media-center-icon:var(--mono-feed-video-center-icon)]',
  '[--media-center-spinner:var(--mono-feed-video-center-spinner)]',
  '[--media-pill-height:var(--mono-feed-video-length-height)] [--media-pill-padding:var(--mono-feed-video-length-padding)]',
].join(' ')
/**
 * With the actions on the picture: the post cuts the soft edge of their scrim at the edges of the picture, thus the scrim is
 * only on the picture. The edge of the picture with forced colors is 1 px out of the picture (--post-edge).
 */
export const postClip = [
  'max-mono-tablet:overflow-clip forced-colors:[overflow-clip-margin:1px] forced-colors:[--post-edge:1px]',
  'max-mono-tablet:[clip-path:inset(calc(-1*var(--post-edge,0px))_calc(var(--post-side,0px)-var(--post-edge,0px)))]',
].join(' ')
/** The ratio of the video: the width divided by the height. */
export const postRatios: Record<ImageFrameRatio, string> = {
  square: '[--post-ratio:var(--mono-ratio-square)]',
  portrait: '[--post-ratio:var(--mono-ratio-portrait)]',
  story: '[--post-ratio:var(--mono-ratio-story)]',
  wide: '[--post-ratio:var(--mono-ratio-wide)]',
}
/**
 * A post in a feed has the height of the feed. In a wide window, a space separates two posts, and the post is the container
 * of its parts: --post-width is the largest width with the ratio of the video that has room in the post. The actions and
 * their focus ring have room at the end side, and the same space is at the start side.
 */
export const postInFeed = [
  'h-full shrink-0 snap-center snap-always mono-tablet:py-(--mono-space-4) mono-tablet:[container-type:size]',
  'mono-tablet:[--post-width:min(100cqw_-_2_*_(var(--mono-feed-video-control-size)_+_2_*_var(--mono-feed-video-actions-gap-wide)),_100cqh_*_var(--post-ratio))]',
].join(' ')
/** On a phone, the picture has the ratio of the screen. A video that is not 9:16 shows complete, on the dark ground. */
export const postComplete = 'max-mono-tablet:[--post-fit:contain]'

/**
 * The picture, with the parts on it. feed-video/forced-colors: the theme of the system does not change a picture. Thus the
 * parts on it keep their colors.
 */
export const picture = [
  'relative min-w-0 overflow-hidden bg-mono-media-ground text-mono-media-fg select-none',
  'rounded-none mono-tablet:rounded-mono-lg',
  'forced-colors:forced-color-adjust-none',
  EDGE,
].join(' ')
/**
 * With no feed: the ratio gives the height, and the picture is never higher than the window. The actions can be higher than
 * the picture, and the picture keeps its ratio (self-end).
 */
export const pictureAlone = 'aspect-(--post-ratio) w-full max-w-[calc(100dvh*var(--post-ratio))] self-end'
/** The space at each side of a picture that is not as wide as its post: in a low window, the height gives the width. */
export const postAlone = '[--post-side:max(0px,(100%_-_100dvh*var(--post-ratio))/2)]'
/** In a feed: the full screen on a phone, and in a wide window the ratio of the video at the center of the post. */
export const pictureInFeed = [
  // On a phone, the picture covers the edge of the feed. Thus the picture shows the ring of a feed that has the focus.
  'max-mono-tablet:[[data-part=feed]:focus-visible_&]:[--edge-ring:block]',
  'size-full mono-tablet:h-auto mono-tablet:w-(--post-width) mono-tablet:self-center mono-tablet:aspect-(--post-ratio)',
].join(' ')

export const film = 'absolute inset-0 block size-full [object-fit:var(--post-fit,cover)]'

/** The picture as a control: it covers the picture, below the other parts. The ring is in the edge. */
export const surface = [
  'absolute inset-0 block size-full cursor-pointer border-0 bg-transparent p-0 outline-none [-webkit-tap-highlight-color:transparent]',
  'focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-media-fg focus-visible:-outline-offset-[calc(var(--mono-focus-ring-width)+var(--mono-focus-ring-offset))]',
  // The dark shade on the two sides of the ring keeps it visible on a light picture.
  'focus-visible:shadow-[inset_0_0_0_calc(var(--mono-focus-ring-width)+2*var(--mono-focus-ring-offset))_var(--mono-color-media-shade)]',
].join(' ')

/** The center: the play icon or the spinner. A press goes to the picture. */
export const center = 'pointer-events-none absolute inset-0 grid place-items-center'
export const centerIcon = '[&>svg]:size-(--media-center-icon)'
/** The length below the play icon (feed-video/quiet). It keeps its place when it does not show: its next check needs it. */
export const lengthPlace =
  'absolute inset-x-0 top-1/2 mt-[calc(var(--media-center-size)/2+var(--mono-feed-video-center-gap))] flex justify-center data-[covered]:invisible'

/**
 * The parts above the picture, from the top to the bottom: the top, the problem of a video that failed, and the information.
 * A part does not cover the one above it, also in a low picture.
 */
const layer = 'absolute inset-0 flex flex-col'
/** A press goes to the picture. */
export const parts = `${layer} pointer-events-none`

/**
 * The top: the name of the feed and the sound. The scrim has its full strength behind the two, then it fades. A press on it
 * goes to the picture, and a press on a control in it goes to the control. A control is not always a button: a segment of a
 * segmented control is an element with a tabindex. The soft edge of the scrim is behind the part below the top.
 */
export const top = [
  'flex shrink-0 items-center justify-between gap-(--mono-space-2) [&_:is(a,button,input,select,textarea,summary,label,[tabindex],[contenteditable])]:pointer-events-auto',
  'ps-(--mono-feed-video-top-padding-start) pe-(--mono-feed-video-top-padding-end) pb-(--mono-feed-video-top-padding-bottom) -mb-(--mono-feed-video-top-padding-bottom)',
  // In a feed on a phone, the top is below the bar of the system.
  'pt-[calc(var(--mono-feed-video-top-offset)_+_var(--post-safe-top,0px))]',
  'bg-[image:linear-gradient(to_bottom,var(--mono-color-media-scrim)_calc(100%-var(--mono-feed-video-top-fade)),transparent)]',
  '[--media-button-size:var(--mono-feed-video-control-size)] [--media-button-icon:var(--mono-feed-video-sound-icon)]',
].join(' ')
export const safeTop = 'max-mono-tablet:[--post-safe-top:env(safe-area-inset-top,0px)]'
/** The row keeps its height with no control in it. */
export const topRow = 'flex min-h-(--mono-feed-video-control-size) min-w-0 items-center font-mono-strong text-mono-body wrap-anywhere'
/** The label of the data saver: at the distance of the start side, because it is not a control. */
export const saverPlace = 'me-[calc(var(--mono-feed-video-top-padding-start)-var(--mono-feed-video-top-padding-end))]'

/** The information at the bottom. It uses the space below the top row, thus a long text does not go over the two. */
export const information =
  'relative mt-auto flex min-h-0 min-w-0 flex-col [&_:is(a,button,input,select,textarea,summary,label,[tabindex],[contenteditable])]:pointer-events-auto'
export const informationShade =
  'pt-(--mono-feed-video-information-fade) bg-[image:linear-gradient(to_top,var(--mono-color-media-shade)_calc(100%-var(--mono-feed-video-information-fade)),transparent)]'
/**
 * The information on the shade. The end side stays free for the actions on a phone. A long text scrolls, and it takes the
 * focus: the arrow keys then scroll it.
 */
export const informationContent = [
  'relative flex min-h-0 min-w-0 flex-col items-start gap-(--mono-feed-video-information-gap) text-mono-small wrap-anywhere outline-none [&>*]:shrink-0',
  'ps-(--mono-feed-video-information-padding-start) pe-[var(--information-end,var(--mono-feed-video-information-padding-end))] pb-(--mono-feed-video-information-offset)',
  'mono-tablet:[--information-end:var(--mono-feed-video-information-padding-start)]',
  'data-[long]:pointer-events-auto data-[long]:overflow-y-auto [scrollbar-color:var(--mono-color-media-track)_transparent] [scrollbar-width:thin]',
  'focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-media-fg focus-visible:-outline-offset-(--mono-focus-ring-width)',
].join(' ')

/** The actions. In a wide window, they are next to the picture and have the colors of the page. */
export const actions = [
  'isolate flex flex-col items-center gap-(--mono-feed-video-action-gap) text-[color:var(--media-button-color,var(--mono-color-media-fg))]',
  '[--media-button-size:var(--mono-feed-video-control-size)] [--media-button-icon:var(--mono-feed-video-action-icon)]',
].join(' ')
/** On a phone, they are on the picture, and a dark cloud below them is their scrim: a soft edge and no box. */
export const actionsOnPicture = [
  'max-mono-tablet:absolute max-mono-tablet:end-[calc(var(--mono-feed-video-actions-inset)_+_var(--post-side,0px))] max-mono-tablet:bottom-(--mono-feed-video-actions-offset)',
  "max-mono-tablet:before:absolute max-mono-tablet:before:-inset-(--mono-feed-video-actions-fade) max-mono-tablet:before:-z-1 max-mono-tablet:before:rounded-mono-full max-mono-tablet:before:bg-mono-media-scrim max-mono-tablet:before:blur-(--mono-feed-video-actions-blur) max-mono-tablet:before:content-['']",
  'mono-tablet:relative mono-tablet:self-end mono-tablet:ms-(--mono-feed-video-actions-gap-wide)',
  'mono-tablet:mb-[calc(var(--mono-feed-video-information-offset)_+_var(--post-below,0px))]',
  'mono-tablet:[--media-button-color:var(--mono-color-role-fg)] mono-tablet:[--media-button-hover:var(--mono-color-role-hover)] mono-tablet:[--media-button-pressed:var(--mono-color-role-pressed)]',
  'mono-tablet:[--media-button-ring:var(--mono-color-role-ring)] mono-tablet:[--media-button-gap:transparent]',
  // feed-video/forced-colors: on the picture, the actions keep their colors. Next to it, they have the colors of the system.
  'max-mono-tablet:forced-colors:forced-color-adjust-none',
].join(' ')
/**
 * With no feed, a picture of 1:1 or 16:9 is too low for the actions on a phone: they would cover the control of the sound.
 * Thus they are next to the picture in each window.
 */
export const actionsNext = [
  // The end margin is the room for the focus ring.
  'relative self-end ms-(--mono-feed-video-actions-gap-wide) me-(--mono-space-1) mb-(--mono-feed-video-information-offset)',
  '[--media-button-color:var(--mono-color-role-fg)] [--media-button-hover:var(--mono-color-role-hover)] [--media-button-pressed:var(--mono-color-role-pressed)]',
  '[--media-button-ring:var(--mono-color-role-ring)] [--media-button-gap:transparent]',
].join(' ')
/** The information then needs no space for the actions. */
export const postNext = '[--information-end:var(--mono-feed-video-information-padding-start)]'
/**
 * In a feed in a wide window, the actions take no width. Thus the picture is at the center of the feed, also in a post with
 * no actions. A picture that is not as high as the post has a space below it (--post-below): the actions end at the picture.
 */
export const actionsInFeed = [
  'mono-tablet:w-0 mono-tablet:items-start mono-tablet:-me-(--mono-feed-video-actions-gap-wide)',
  'mono-tablet:[--post-below:calc((100cqh_-_var(--post-width)_/_var(--post-ratio))_/_2)]',
].join(' ')
export const action = 'flex flex-col items-center'
/** An action with a number: the button has a space below the icon for the number. */
export const actionWithCount = [
  'flex flex-col items-center [--media-button-radius:var(--mono-radius-lg)]',
  '[--media-button-below:calc(var(--mono-line-height-micro)-var(--mono-feed-video-action-count-overlap))]',
].join(' ')
/** The number is on the button, at its bottom edge. A press goes to the button. */
export const actionCount = [
  'pointer-events-none relative -mt-(--mono-line-height-micro) font-mono-strong text-mono-micro tabular-nums',
  '[[data-disabled]~&]:opacity-(--mono-opacity-disabled)',
].join(' ')

/** feed-video/progress: the line at the bottom edge. It starts at the left in each language. */
export const progress = 'pointer-events-none absolute inset-x-0 bottom-0 h-(--mono-feed-video-progress-height) bg-mono-media-track'
export const progressPart = 'block size-full origin-left scale-x-(--post-progress) bg-mono-media-fg'

/**
 * feed-video/failed: the shade is on the complete picture, behind each part. feed-video/forced-colors: the parts then have the
 * colors of the system, because the shade covers the picture. Firefox keeps the text color that comes from the parent, thus
 * the text has its color here. In a low picture with a large text of the user, the parts scroll, thus Try again is available.
 */
export const failedParts = `${layer} overflow-y-auto bg-mono-media-shade forced-colors:forced-color-adjust-auto forced-colors:text-[CanvasText]`
/** The problem and Try again. They keep their size, and a long information scrolls below them. */
export const failure =
  'flex flex-[1_0_auto] flex-col items-center justify-center gap-(--mono-space-2) px-(--mono-space-4) py-(--mono-space-2) text-center text-mono-caption wrap-anywhere'
