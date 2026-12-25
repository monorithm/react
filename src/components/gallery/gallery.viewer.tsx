// The full-screen viewer of the Gallery (contract: ir/contracts/gallery.json, gallery/viewer, gallery/zoom). Base UI (the
// dialog) gives the modal state, the focus, the scroll lock, and Escape.
import { Dialog } from '@base-ui/react/dialog'
import { type KeyboardEvent, type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { IconClose, IconMinus, IconPlus } from '@monorithm/react/icons'
import { Button } from '../button/button'
import { IconButton } from '../icon-button/icon-button'
import { edgeRing } from '../image-frame/image-frame.on-media'
import { useImagePhase } from '../image-frame/image-frame.phase'
import { type MenuAxes, NO_AXES } from '../menu/menu.axes'
import { Spinner } from '../progress/progress.spinner'
import { useBack } from './gallery.back'
import { Arrows, type GalleryPhoto } from './gallery.controls'
import { ZoomEngine } from './gallery.gesture'
import type { GalleryMessages } from './gallery.messages'
import { useTrack } from './gallery.track'
import { MAX_ZOOM, type Point } from './gallery.zoom'
import * as look from './gallery.variants'

export interface ViewerProps {
  open: boolean
  onClose: () => void
  title: string
  photos: readonly GalleryPhoto[]
  altOf: (index: number) => string
  /** The address of the photo that the gallery shows. */
  shownOf: (index: number) => string | undefined
  counter: string
  messages: GalleryMessages
  index: number
  /** The user went to a photo with an arrow or a key. */
  onSelect: (index: number) => void
  /** The user went to a photo with a swipe. */
  onSwipe: (index: number) => void
  axes: MenuAxes
  /** The action that gets the focus at the close. */
  origin: RefObject<HTMLButtonElement | null>
  /** The point of the tap that opened the viewer. */
  tap: RefObject<Point | null>
}

interface PhotoProps {
  photo: GalleryPhoto
  alt: string
  /** The address of the photo that the gallery shows. */
  shown: () => string | undefined
  near: boolean
  messages: GalleryMessages
  /** Called at Try again, before the action goes away: the focus must stay in the viewer. */
  onRetry: () => void
}

function Photo({ photo, alt, shown, near, messages, onRetry }: PhotoProps) {
  const ref = useRef<HTMLImageElement>(null)
  // The thumbnail is small, but the browser usually has it.
  const [placeholder] = useState(() => shown() ?? photo.thumbnail ?? photo.src)
  const [attempt, setAttempt] = useState(0)
  const [phase, settle] = useImagePhase(ref, `${photo.src} ${photo.srcSet} ${attempt}`)
  const loading = near ? 'eager' : 'lazy'
  if (phase === 'failed')
    return (
      <span data-part="message" className={look.viewerMessage}>
        {messages.failed}
        <Button
          size="sm"
          onClick={() => {
            onRetry()
            setAttempt((n) => n + 1)
          }}
        >
          {messages.retry}
        </Button>
      </span>
    )
  return (
    <>
      <span data-part="photo" className={look.viewerPhoto}>
        {/* gallery/load: the photo of the gallery shows until the larger one is loaded. */}
        {photo.srcSet && phase === 'loading' ? <img src={placeholder} alt="" aria-hidden="true" loading={loading} className={look.viewerImage} /> : null}
        <img
          key={attempt}
          ref={ref}
          alt={alt}
          loading={loading}
          decoding="async"
          draggable={false}
          sizes={photo.srcSet ? '100vw' : undefined}
          srcSet={photo.srcSet}
          src={photo.src}
          onLoad={() => settle('loaded')}
          onError={() => settle('failed')}
          className={look.viewerImage}
        />
      </span>
      {phase === 'loading' && near ? (
        <span className={look.viewerMessage}>
          <Spinner label={messages.loading} />
        </span>
      ) : null}
    </>
  )
}

type ContentProps = Omit<ViewerProps, 'open' | 'title' | 'axes' | 'origin'> & { closeRef: RefObject<HTMLButtonElement | null> }

/** The content of the open viewer. It comes with each open, thus the zoom and the row start again. */
function ViewerContent({ onClose, photos, altOf, shownOf, counter, messages, index, onSelect, onSwipe, tap, closeRef }: ContentProps) {
  const trackRef = useRef<HTMLUListElement>(null)
  const [scale, setScale] = useState(1)
  const current = useRef(index)
  const [engine] = useState(() => {
    const photo = () => trackRef.current?.children[current.current]?.querySelector<HTMLElement>('[data-part="photo"]') ?? null
    return new ZoomEngine({
      stage: () => trackRef.current,
      photo,
      natural: () => {
        const image = photo()?.querySelector<HTMLImageElement>('img:not([aria-hidden])')
        return { width: image?.naturalWidth ?? 0, height: image?.naturalHeight ?? 0 }
      },
      slop: () => Number.parseFloat(trackRef.current ? getComputedStyle(trackRef.current).getPropertyValue('--mono-gallery-drag-slop') : '') || 8,
      change: setScale,
    })
  })
  // gallery/zoom: a different photo starts with no zoom, also when the app changes the photo or gives it a new address.
  const address = photos[index]?.src
  const last = useRef(address)
  useLayoutEffect(() => {
    if (current.current !== index || last.current !== address) engine.reset()
    current.current = index
    last.current = address
  }, [engine, index, address])
  const track = useTrack(trackRef, index, onSwipe)
  const zoomed = scale > 1

  // The row of the photos has no control, but the keys of the viewer operate from it.
  const keepFocus = () => trackRef.current?.focus({ preventScroll: true })

  const go = (to: number) => {
    if (to >= 0 && to < photos.length) onSelect(to)
  }

  useEffect(() => {
    if (tap.current) engine.remember(tap.current)
    tap.current = null
    const el = trackRef.current
    if (!el) return
    // React adds passive listeners for the wheel and for a touch. These two must stop the scroll of the browser.
    const stay = (event: TouchEvent) => {
      if (event.cancelable && (event.touches.length > 1 || engine.zoom.scale > 1)) event.preventDefault()
    }
    el.addEventListener('wheel', engine.onWheel, { passive: false })
    el.addEventListener('touchmove', stay, { passive: false })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(engine.resize)
    observer?.observe(el)
    return () => {
      observer?.disconnect()
      el.removeEventListener('wheel', engine.onWheel)
      el.removeEventListener('touchmove', stay)
    }
  }, [engine, tap])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const next = trackRef.current && getComputedStyle(trackRef.current).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') go(index + (event.key === next ? 1 : -1))
    else if (event.key === '+' || event.key === '=') engine.stepUp()
    else if (event.key === '-') engine.stepDown()
    else return
    event.preventDefault()
  }

  return (
    // The keys operate from each control of the viewer.
    <div className="contents" onKeyDown={onKeyDown}>
      <div data-part="bar" className={look.bar}>
        <span aria-hidden="true" data-part="viewer-counter" className={look.barCounter}>
          {counter}
        </span>
        <IconButton label={messages.zoomOut} icon={<IconMinus />} disabled={!zoomed} onClick={engine.stepDown} />
        <IconButton label={messages.zoomIn} icon={<IconPlus />} disabled={scale >= MAX_ZOOM} onClick={engine.stepUp} />
        <IconButton ref={closeRef} label={messages.close} icon={<IconClose />} data-part="close" onClick={onClose} />
      </div>
      <div className={look.stage}>
        <ul
          ref={trackRef}
          role="list"
          // gallery/keys: an area that scrolls is a stop of the Tab key.
          tabIndex={photos.length > 1 ? 0 : -1}
          data-part="viewer-track"
          data-zoomed={zoomed || undefined}
          onScroll={track.onScroll}
          onWheel={track.onTake}
          onPointerDown={(event) => {
            track.onTake(event)
            engine.onPointerDown(event)
          }}
          onPointerMove={engine.onPointerMove}
          onPointerUp={engine.onPointerUp}
          onPointerCancel={engine.onPointerCancel}
          className={look.viewerTrack}
        >
          {photos.map((photo, i) => (
            <li key={photo.src} className={look.viewerSlide}>
              <Photo photo={photo} alt={altOf(i)} shown={() => shownOf(i)} near={Math.abs(i - index) <= 1} messages={messages} onRetry={keepFocus} />
            </li>
          ))}
        </ul>
        <Arrows index={index} count={photos.length} messages={messages} onGo={go} />
        <span aria-hidden="true" data-part="ring" className={edgeRing} />
      </div>
    </div>
  )
}

export function Viewer({ open, axes = NO_AXES, origin, title, ...content }: ViewerProps) {
  const { onClose } = content
  const closeRef = useRef<HTMLButtonElement>(null)
  useBack(open, onClose)
  const finalFocus = useCallback(() => origin.current, [origin])
  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <Dialog.Portal>
        <Dialog.Popup
          data-mono="gallery"
          data-part="viewer"
          // The viewer is dark in each theme. The density, the motion, and the direction come from the gallery.
          data-theme="dark"
          data-density={axes.density}
          data-motion={axes.motion}
          lang={axes.lang}
          dir={axes.dir}
          aria-label={title}
          initialFocus={closeRef}
          finalFocus={finalFocus}
          className={look.viewer}
        >
          <ViewerContent {...content} closeRef={closeRef} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
