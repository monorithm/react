// The Image frame of the language (contract: ir/contracts/image-frame.json): one image at a fixed ratio. The frame has
// its full size in each state, thus the layout does not move. Base UI has no part for an image with these states. The
// tokens and the geometry of the contract give the look (image-frame.variants.ts, components.css).
import { type ReactNode, type Ref, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { cx } from '@monorithm/react/lib/cx'
import { SkeletonShape } from '../progress/progress.skeleton'
import { FailedMessage, ProcessingMessage } from './image-frame.message'
import { useImagePhase } from './image-frame.phase'
import { SharedMotion, sharedStyle } from './image-frame.shared'
import { frame, frameEmpty, frameImage, frameRadii, frameRatios, frameShape, frameShared, frameThumbnail, type ImageFrameRadius, type ImageFrameRatio } from './image-frame.variants'

export interface ImageFrameProps {
  /**
   * The alternative text: the name of the image in each state (image-frame/name). Give an empty text only for an image
   * that is a decoration.
   */
  alt: string
  /** square 1 : 1, portrait 4 : 5 (the default), story 9 : 16, or wide 16 : 9 (image-frame/ratio). */
  ratio?: ImageFrameRatio
  /** lg on a card (the default), md for a thumbnail, none in the full-screen feed (image-frame/radius). */
  radius?: ImageFrameRadius
  /** The address of the sharp image. With no address, the frame stays in the loading state. */
  src?: string
  /** The sizes of the image, for example "bag-480.jpg 480w, bag-960.jpg 960w" (image-frame/source). */
  srcSet?: string
  /**
   * The width of the frame for the choice of the size. An image that is not the first image measures its frame ("auto")
   * in a browser that can do this. Give it for the first image of a page.
   */
  sizes?: string
  /** The address of the thumbnail. It shows until the sharp image is loaded (image-frame/thumbnail). */
  thumbnail?: string
  /** True for the first image of a page: it loads immediately. Each other image loads near the screen (image-frame/lazy). */
  first?: boolean
  /** True after an upload, until the media processing has prepared the image (image-frame/processing). */
  processing?: boolean
  processingLabel?: string
  failedLabel?: string
  retryLabel?: string
  /**
   * The name of a photo that is on a card and on the page that the card opens (image-frame/shared-element). Give the image
   * on the card and the image on the page the same name, for example the id of the item: the photo then moves from the one
   * place to the other. At most one image with this name shows at one time. The app starts the transition, for example with
   * document.startViewTransition or with its router. A browser with no view transitions changes the page with no motion.
   */
  transitionName?: string
  /** Called one time for each address, when the sharp image is loaded. */
  onLoad?: () => void
  /** Called when the sharp image cannot load. Try again is a new load. */
  onError?: () => void
  /** Called at Try again, before the image loads again. */
  onRetry?: () => void
  /**
   * Content on the image, for example a counter. Give each item its position in the frame. The colors of a link or a button follow
   * the theme, and not the image. Thus give the item data-theme="dark" on a dark image, and data-theme="light" on a light image.
   */
  children?: ReactNode
  id?: string
  className?: string
  /** One more description of the image. */
  'aria-describedby'?: string
  /** The frame. The data attributes also go to it. */
  ref?: Ref<HTMLDivElement>
}

export function ImageFrame({
  alt,
  ratio = 'portrait',
  radius = 'lg',
  src,
  srcSet,
  sizes,
  thumbnail,
  first = false,
  processing = false,
  processingLabel = 'Processing',
  failedLabel = 'Cannot show the image',
  retryLabel = 'Try again',
  transitionName,
  onLoad,
  onError,
  onRetry,
  children,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: ImageFrameProps) {
  const [attempt, setAttempt] = useState(0)
  const frameRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const thumbnailRef = useRef<HTMLImageElement>(null)
  const actionRef = useRef<HTMLButtonElement>(null)
  const [phase, settle] = useImagePhase(imageRef, `${src} ${srcSet} ${attempt}`, (result) => (result === 'loaded' ? onLoad?.() : onError?.()))
  const [small, settleSmall] = useImagePhase(thumbnailRef, thumbnail ?? '')
  // image-frame/processing: an image that failed before the processing can be ready after it. Thus the frame asks for it again.
  const [wasProcessing, setWasProcessing] = useState(processing)
  if (wasProcessing !== processing) {
    setWasProcessing(processing)
    if (!processing && phase === 'failed') setAttempt((n) => n + 1)
  }
  const state = processing ? 'processing' : phase
  const available = Boolean(src || srcSet)
  useImperativeHandle(ref, () => frameRef.current as HTMLDivElement, [])

  // image-frame/retry: after Try again, the action goes away, thus the frame holds the focus. It is not a stop of the Tab
  // key: a script can focus it only after this. If the image fails again, the action gets the focus back.
  const [holdsFocus, setHoldsFocus] = useState(false)
  useKeptFocus(frameRef, () => {
    setHoldsFocus(true)
    if (frameRef.current) frameRef.current.tabIndex = -1
    return frameRef.current
  })
  useLayoutEffect(() => {
    if (state === 'failed' && document.activeElement === frameRef.current) actionRef.current?.focus({ preventScroll: true })
  }, [state])

  const retry = () => {
    onRetry?.()
    setHoldsFocus(true)
    setAttempt((n) => n + 1)
  }

  // image-frame/lazy: the browser loads the first image immediately, and each other image near the screen. The attribute
  // must come before the address in the element: some browsers start the load when they read the address.
  const loading = first ? 'eager' : 'lazy'
  const hasImage = available && (state === 'loading' || state === 'loaded')
  // image-frame/name: the frame has the alternative text as its name when no image element is there. After Try again, the
  // frame has the focus, thus it keeps the name.
  const named = alt !== '' && (!hasImage || holdsFocus)
  return (
    <div
      {...data}
      ref={frameRef}
      id={id}
      data-mono="image-frame"
      data-ratio={ratio}
      data-state={state}
      role={named ? 'group' : undefined}
      aria-label={named ? alt : undefined}
      aria-describedby={hasImage ? undefined : description}
      style={transitionName ? sharedStyle(transitionName, radius) : undefined}
      className={cx(frame, frameRatios[ratio], frameRadii[radius], (state === 'failed' || state === 'processing') && frameEmpty, transitionName && frameShared, className)}
    >
      {/* image-frame/loading: the shape shows until an image shows. */}
      {state === 'loading' && !(thumbnail && small === 'loaded') ? (
        <span aria-hidden="true" className={frameShape}>
          <SkeletonShape kind="media" radius={radius === 'none' ? 'sm' : radius} className="size-full" />
        </span>
      ) : null}
      {/* image-frame/thumbnail: the thumbnail is below the sharp image. Assistive technology does not read it. */}
      {thumbnail && (state === 'loading' || state === 'loaded') && small !== 'failed' ? (
        <img
          ref={thumbnailRef}
          alt=""
          aria-hidden="true"
          data-part="thumbnail"
          data-covered={state === 'loaded' ? '' : undefined}
          loading={loading}
          decoding="async"
          src={thumbnail}
          onLoad={() => settleSmall('loaded')}
          onError={() => settleSmall('failed')}
          className={frameThumbnail}
        />
      ) : null}
      {hasImage ? (
        <img
          // A new element for each attempt: the browser asks for the image again. Also for a new address: an element keeps its
          // old picture until the new one is there.
          key={`${attempt} ${src} ${srcSet}`}
          ref={imageRef}
          alt={alt}
          aria-describedby={description}
          data-part="image"
          // image-frame/lazy: the first image shows as soon as the browser has it. A page from the server has no script at that time.
          data-shown={state === 'loaded' || (first && !thumbnail) ? '' : undefined}
          loading={loading}
          fetchPriority={first ? 'high' : undefined}
          decoding={first ? undefined : 'async'}
          // image-frame/source: the browser selects the smallest size that fills the frame.
          sizes={sizes ?? (srcSet && !first ? 'auto, 100vw' : undefined)}
          srcSet={srcSet}
          src={src}
          onLoad={() => settle('loaded')}
          onError={() => settle('failed')}
          className={frameImage}
        />
      ) : null}
      {state === 'failed' ? <FailedMessage text={failedLabel} action={retryLabel} onRetry={retry} actionRef={actionRef} /> : null}
      {state === 'processing' ? <ProcessingMessage text={processingLabel} /> : null}
      {children}
      {transitionName ? <SharedMotion /> : null}
    </div>
  )
}
