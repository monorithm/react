// The Image frame of the language (contract: ir/contracts/image-frame.json): one image at a fixed ratio. The frame has
// its full size in each state, thus the layout does not move. Base UI has no part for an image with these states. The
// tokens and the geometry of the contract give the look (image-frame.variants.ts, components.css).
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { SkeletonShape } from '../progress/progress.skeleton'
import { FailedMessage, ProcessingMessage } from './image-frame.message'
import { useImagePhase } from './image-frame.phase'
import { frame, frameImage, frameRadii, frameRatios, frameShape, frameThumbnail, type ImageRadius, type ImageRatio } from './image-frame.variants'

export interface ImageFrameProps {
  /**
   * The alternative text: the name of the image in each state (image-frame/name). Give an empty text only for an image
   * that is a decoration.
   */
  alt: string
  /** square 1 : 1, portrait 4 : 5 (the default), story 9 : 16, or wide 16 : 9 (image-frame/ratio). */
  ratio?: ImageRatio
  /** lg on a card (the default), md for a thumbnail, none in the full-screen feed (image-frame/radius). */
  radius?: ImageRadius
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
  /** Called when the sharp image is loaded. */
  onLoad?: () => void
  /** Called when the sharp image cannot load. */
  onError?: () => void
  /** Called at Try again, before the image loads again. */
  onRetry?: () => void
  /** Content on the image, for example a counter. Give each item its position in the frame. */
  children?: ReactNode
  id?: string
  className?: string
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
  onLoad,
  onError,
  onRetry,
  children,
  id,
  className,
}: ImageFrameProps) {
  const [attempt, setAttempt] = useState(0)
  const frameRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const thumbnailRef = useRef<HTMLImageElement>(null)
  const actionRef = useRef<HTMLButtonElement>(null)
  const [phase, settle] = useImagePhase(imageRef, `${src} ${srcSet} ${attempt}`)
  const [small, settleSmall] = useImagePhase(thumbnailRef, thumbnail ?? '')
  const state = processing ? 'processing' : phase
  const available = Boolean(src || srcSet)

  // image-frame/retry: after Try again, the frame holds the focus. If the image fails again, the action gets it back.
  useLayoutEffect(() => {
    if (state === 'failed' && document.activeElement === frameRef.current) actionRef.current?.focus({ preventScroll: true })
  }, [state])

  const retry = () => {
    onRetry?.()
    // The action goes away, thus the focus moves to the frame and not to the top of the page. The frame is not a stop
    // of Tab: a script can focus it only after this press.
    if (frameRef.current) {
      frameRef.current.tabIndex = -1
      frameRef.current.focus({ preventScroll: true })
    }
    setAttempt((n) => n + 1)
  }

  // image-frame/lazy: the browser loads the first image immediately, and each other image near the screen. The attribute
  // must come before the address in the element: some browsers start the load when they read the address.
  const loading = first ? 'eager' : 'lazy'
  const named = alt !== '' && (state === 'failed' || state === 'processing')
  return (
    <div
      ref={frameRef}
      id={id}
      data-mono="image-frame"
      data-ratio={ratio}
      data-state={state}
      // image-frame/name: while no image element is there, the frame has the alternative text as its name.
      role={named ? 'group' : undefined}
      aria-label={named ? alt : undefined}
      className={cx(frame, frameRatios[ratio], frameRadii[radius], className)}
    >
      {/* image-frame/loading: the shape shows until an image shows. */}
      {state === 'loading' && !(thumbnail && small === 'loaded') ? (
        <span aria-hidden="true" className={frameShape}>
          <SkeletonShape kind="media" radius="sm" className="size-full" />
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
      {available && (state === 'loading' || state === 'loaded') ? (
        <img
          // A new element for each attempt: the browser asks for the image again.
          key={attempt}
          ref={imageRef}
          alt={alt}
          data-part="image"
          data-shown={state === 'loaded' ? '' : undefined}
          loading={loading}
          fetchPriority={first ? 'high' : undefined}
          decoding={first ? undefined : 'async'}
          // image-frame/source: the browser selects the smallest size that fills the frame.
          sizes={sizes ?? (srcSet && !first ? 'auto, 100vw' : undefined)}
          srcSet={srcSet}
          src={src}
          onLoad={() => {
            settle('loaded')
            onLoad?.()
          }}
          onError={() => {
            settle('failed')
            onError?.()
          }}
          className={frameImage}
        />
      ) : null}
      {state === 'failed' ? <FailedMessage text={failedLabel} action={retryLabel} onRetry={retry} actionRef={actionRef} /> : null}
      {state === 'processing' ? <ProcessingMessage text={processingLabel} /> : null}
      {children}
    </div>
  )
}
