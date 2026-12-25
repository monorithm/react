// The look of the Feed video (contract: ir/contracts/feed-video.json). The tokens and the geometry of the contract
// (--mono-feed-video-*, components.css) give each value. Below 768 px, the actions are on the picture. From 768 px, the
// picture is a column at the center, and the actions are next to it (feed-video/layout).

/** The list of the posts. feed-video/feed: a scroll stops at a post. */
export const feed = [
  'relative h-full snap-y snap-mandatory overflow-x-hidden overflow-y-auto overscroll-contain outline-none',
  '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  // The ring is in the edge, because the feed goes to the edges of the screen.
  'focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-ring focus-visible:-outline-offset-(--mono-focus-ring-width)',
].join(' ')

/** A post. It cuts the soft edge of the scrim of the actions, thus the scrim is only on the picture. */
export const post = [
  'group/post relative flex w-full min-w-0 justify-center text-start max-mono-tablet:overflow-clip',
  '[--media-center-size:var(--mono-feed-video-center-size)] [--media-center-icon:var(--mono-feed-video-center-icon)]',
  '[--media-center-spinner:var(--mono-feed-video-center-spinner)]',
  '[--media-pill-height:var(--mono-feed-video-length-height)] [--media-pill-padding:var(--mono-feed-video-length-padding)]',
].join(' ')
/** A post in a feed has the height of the feed. In a wide window, a space separates two posts. */
export const postInFeed = 'h-full shrink-0 snap-center snap-always mono-tablet:py-(--mono-space-4)'

/** The picture, with the parts on it. */
export const picture = [
  'relative min-w-0 overflow-hidden bg-mono-media-ground text-mono-media-fg select-none',
  'rounded-none mono-tablet:rounded-mono-lg',
].join(' ')
/** With no feed: the ratio gives the height, and the picture is never higher than the window. */
export const pictureAlone = 'aspect-(--mono-ratio-story) w-full max-w-[calc(100dvh*var(--mono-ratio-story))]'
/** In a feed: the full screen on a phone, and the ratio at the height of the feed in a wide window. */
export const pictureInFeed = [
  // On a phone, the picture covers the edge of the feed. Thus the picture shows the ring of a feed that has the focus.
  'max-mono-tablet:[[data-part=feed]:focus-visible_&]:[--edge-ring:block]',
  'size-full mono-tablet:w-auto mono-tablet:aspect-(--mono-ratio-story)',
  // The actions have room at the end side, also in a window that is high and narrow.
  'mono-tablet:max-w-[calc(100%-2*(var(--mono-feed-video-control-size)+var(--mono-feed-video-actions-gap-wide)))]',
].join(' ')

export const film = 'absolute inset-0 block size-full object-cover'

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
/** The length below the play icon (feed-video/quiet). */
export const lengthPlace = 'absolute inset-x-0 top-1/2 mt-[calc(var(--media-center-size)/2+var(--mono-feed-video-center-gap))] flex justify-center'

/** The top: the name of the feed and the sound. The scrim has its full strength behind the two, then it fades. */
export const top = [
  'pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-(--mono-space-2) [&_button]:pointer-events-auto [&_a]:pointer-events-auto',
  'ps-(--mono-feed-video-top-padding-start) pe-(--mono-feed-video-top-padding-end) pb-(--mono-feed-video-top-padding-bottom)',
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

/** The shade at the bottom. It ends below the top row, thus a long text does not go over the two. */
export const information = [
  'pointer-events-none absolute inset-x-0 bottom-0 flex min-w-0 flex-col pt-(--mono-feed-video-information-fade) [&_button]:pointer-events-auto [&_a]:pointer-events-auto',
  'max-h-[calc(100%_-_var(--mono-feed-video-top-offset)_-_var(--post-safe-top,0px)_-_var(--mono-feed-video-control-size))]',
  'bg-[image:linear-gradient(to_top,var(--mono-color-media-shade)_calc(100%-var(--mono-feed-video-information-fade)),transparent)]',
].join(' ')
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

/**
 * The actions. On a phone, they are on the picture, and a dark cloud below them is their scrim: a soft edge and no box. In
 * a wide window, they are next to the picture and have the colors of the page.
 */
export const actions = [
  'isolate flex flex-col items-center gap-(--mono-feed-video-action-gap) text-[color:var(--media-button-color,var(--mono-color-media-fg))]',
  '[--media-button-size:var(--mono-feed-video-control-size)] [--media-button-icon:var(--mono-feed-video-action-icon)]',
  'max-mono-tablet:absolute max-mono-tablet:end-(--mono-feed-video-actions-inset) max-mono-tablet:bottom-(--mono-feed-video-actions-offset)',
  "max-mono-tablet:before:absolute max-mono-tablet:before:-inset-(--mono-feed-video-actions-fade) max-mono-tablet:before:-z-1 max-mono-tablet:before:rounded-mono-full max-mono-tablet:before:bg-mono-media-scrim max-mono-tablet:before:blur-(--mono-feed-video-actions-blur) max-mono-tablet:before:content-['']",
  'mono-tablet:relative mono-tablet:self-end mono-tablet:ms-(--mono-feed-video-actions-gap-wide) mono-tablet:mb-(--mono-feed-video-information-offset)',
  'mono-tablet:[--media-button-color:var(--mono-color-role-fg)] mono-tablet:[--media-button-hover:var(--mono-color-role-hover)] mono-tablet:[--media-button-pressed:var(--mono-color-role-pressed)]',
  'mono-tablet:[--media-button-ring:var(--mono-color-role-ring)] mono-tablet:[--media-button-gap:transparent]',
].join(' ')
/**
 * In a feed in a wide window, the actions take no width. Thus the picture is at the center of the feed, also in a post with
 * no actions.
 */
export const actionsInFeed = 'mono-tablet:w-0 mono-tablet:items-start mono-tablet:-me-(--mono-feed-video-actions-gap-wide)'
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

/** feed-video/failed: the shade is on the complete picture. */
export const failure = [
  'absolute inset-0 flex flex-col items-center justify-center gap-(--mono-space-2) bg-mono-media-shade p-(--mono-space-4) text-center text-mono-caption wrap-anywhere',
].join(' ')
