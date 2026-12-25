// The Gallery of the language (contract: ir/contracts/gallery.json): the photos of one item. The photos are in one row that
// the browser scrolls, thus a swipe, an arrow, a key, and a thumbnail move the same row. The tokens and the geometry of
// the contract give the look (gallery.variants.ts, components.css).
import { type KeyboardEvent, type MouseEvent, type Ref, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconFullscreen } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { ImageFrame } from '../image-frame/image-frame'
import { edgeRing, MediaButton, mediaPill } from '../image-frame/image-frame.on-media'
import { frameRatios, type ImageFrameRatio } from '../image-frame/image-frame.variants'
import { axesOf, NO_AXES } from '../menu/menu.axes'
import { Arrows, type GalleryPhoto } from './gallery.controls'
import { ENGLISH, type GalleryMessages } from './gallery.messages'
import { useTrack } from './gallery.track'
import { Viewer } from './gallery.viewer'
import type { Point } from './gallery.zoom'
import * as look from './gallery.variants'

export interface GalleryProps {
  /** The name of the item in the photos, for example "Travel bag" (gallery/role). */
  title: string
  /** The photos. The first one is the cover. Each one has a different address. */
  photos: readonly GalleryPhoto[]
  /** The ratio of each photo in the gallery. The default is portrait, 4 : 5. The viewer has no crop. */
  ratio?: ImageFrameRatio
  /** The photo that shows, from 0. With no index, the gallery keeps it. */
  index?: number
  defaultIndex?: number
  /** Called when a different photo shows. */
  onIndexChange?: (index: number) => void
  /** True for the first gallery of a page: its first photo loads immediately (gallery/load). */
  first?: boolean
  /** The width of the photo for the choice of the size, for example "(width < 768px) 100vw, 560px". */
  sizes?: string
  /** The locale of the digits. The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The texts in the language of the user. A text that you do not give is English. */
  messages?: Partial<GalleryMessages>
  id?: string
  className?: string
  'aria-describedby'?: string
  /** The group. The data attributes also go to it. */
  ref?: Ref<HTMLDivElement>
}

/** gallery/dots: more photos have the counter only. */
const MAX_DOTS = 6

export function Gallery({
  title,
  photos,
  ratio = 'portrait',
  index: given,
  defaultIndex = 0,
  onIndexChange,
  first = false,
  sizes,
  locale,
  messages: own,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: GalleryProps) {
  const emit = useMoment('gallery')
  const messages = withMessages(ENGLISH, own)
  const [inner, setInner] = useState(defaultIndex)
  const count = photos.length
  const index = Math.min(Math.max(given ?? inner, 0), Math.max(count - 1, 0))
  const [open, setOpen] = useState(false)
  // The app can remove each photo while the viewer is open.
  if (open && count === 0) setOpen(false)
  const [axes, setAxes] = useState(NO_AXES)
  const [spoken, setSpoken] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLUListElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const expandRef = useRef<HTMLButtonElement>(null)
  const tap = useRef<Point | null>(null)
  useImperativeHandle(ref, () => rootRef.current as HTMLDivElement, [])
  // The app can remove the photo of the thumbnail that has the focus.
  useKeptFocus(rootRef, () => listRef.current?.querySelector<HTMLElement>('[aria-current]') ?? expandRef.current)

  const altOf = (i: number): string => photos[i]?.alt ?? messages.alt(title, i + 1, count)
  const digits = new Intl.NumberFormat(locale)
  const counter = messages.counter(digits.format(index + 1), digits.format(count))

  const show = (to: number): boolean => {
    if (to === index || to < 0 || to >= count) return false
    if (given === undefined) setInner(to)
    onIndexChange?.(to)
    return true
  }
  /** The photo of the last announcement. */
  const told = useRef(index)
  // gallery/announce: a photo that comes with no announcement, for example with a swipe, removes the text. The same text can then
  // come again, and assistive technology tells it again.
  useLayoutEffect(() => {
    if (told.current !== index) setSpoken('')
  }, [index])
  /** An arrow, a key, or a thumbnail. */
  const select = (to: number) => {
    if (!show(to)) return
    told.current = to
    emit('select')
    // gallery/announce: the position is in the text of a photo that has no text of its own.
    setSpoken(photos[to]?.alt ? `${altOf(to)}. ${messages.photo(to + 1, count)}` : altOf(to))
  }
  /** gallery/swipe: assistive technology is on the photo that comes, thus there is no announcement. */
  const swipe = (to: number) => {
    if (show(to)) emit('snap')
  }
  const track = useTrack(trackRef, index, swipe)
  /** gallery/load: the address that the gallery shows for a photo, or nothing if the photo did not load. */
  const shownOf = (i: number): string | undefined => {
    const image = trackRef.current?.children[i]?.querySelector<HTMLImageElement>('[data-part="image"]')
    return image?.complete && image.naturalWidth ? image.currentSrc : undefined
  }

  // The thumbnail of the photo comes into view in its column. The page does not scroll.
  useLayoutEffect(() => {
    const list = listRef.current
    const item = list?.children[index]
    if (!list || !(item instanceof HTMLElement)) return
    const [top, bottom] = [item.offsetTop, item.offsetTop + item.offsetHeight]
    if (top < list.scrollTop) list.scrollTop = top - item.offsetHeight / 2
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + item.offsetHeight / 2
  }, [index])

  const setViewer = (next: boolean) => {
    if (next === open) return
    if (next) setAxes(axesOf(rootRef.current))
    emit(next ? 'open' : 'close')
    setOpen(next)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // React gives the keys of the viewer to the gallery too. The viewer has its own keys. A disabled arrow stops the
    // default action of a key, thus the handler does not examine it.
    if (!(event.target instanceof Node) || !rootRef.current?.contains(event.target)) return
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const inList = listRef.current?.contains(event.target) ?? false
    const next = getComputedStyle(rootRef.current).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const step =
      event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? (event.key === next ? 1 : -1) : inList && event.key === 'ArrowDown' ? 1 : inList && event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const to = Math.min(Math.max(index + step, 0), count - 1)
    select(to)
    // gallery/keys: the focus moves with the photo.
    if (inList) listRef.current?.children[to]?.querySelector('button')?.focus({ preventScroll: true })
  }

  /** A press on the photo opens the viewer. A press on an action of the photo, for example Try again, does not. */
  const onPhoto = (event: MouseEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest('button')) return
    tap.current = { x: event.clientX, y: event.clientY }
    setViewer(true)
  }

  return (
    <div
      {...data}
      ref={rootRef}
      id={id}
      data-mono="gallery"
      role="group"
      aria-label={title}
      aria-describedby={description}
      onKeyDown={onKeyDown}
      className={cx(look.gallery, className)}
    >
      <div className={look.layout}>
        {count > 1 ? (
          <div className={look.thumbnails}>
            <ul ref={listRef} role="list" data-part="thumbnails" className={look.thumbnailList}>
              {photos.map((photo, i) => (
                <li key={photo.src} className="flex">
                  <button
                    type="button"
                    data-part="thumbnail"
                    aria-label={messages.photo(i + 1, count)}
                    aria-current={i === index ? 'true' : undefined}
                    // gallery/keys: one stop of the Tab key.
                    tabIndex={i === index ? 0 : -1}
                    onClick={() => select(i)}
                    className={cx(look.thumbnail, frameRatios[ratio])}
                  >
                    <img
                      src={photo.thumbnail ?? photo.src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      // The sign of the browser for a failed image does not show. The photo has the message.
                      onError={(event) => event.currentTarget.setAttribute('data-failed', '')}
                      className={look.thumbnailImage}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div data-part="frame" className={look.frame}>
          <ul
            ref={trackRef}
            role="list"
            // gallery/keys: an area that scrolls is a stop of the Tab key.
            tabIndex={count > 1 ? 0 : -1}
            data-part="track"
            onScroll={track.onScroll}
            onPointerDown={track.onTake}
            onWheel={track.onTake}
            className={look.track}
          >
            {photos.map((photo, i) => (
              <li key={photo.src} data-part="photo" onClick={onPhoto} className={look.slide}>
                <ImageFrame
                  alt={altOf(i)}
                  ratio={ratio}
                  radius="none"
                  src={photo.src}
                  srcSet={photo.srcSet}
                  sizes={sizes}
                  thumbnail={photo.thumbnail}
                  first={first && i === 0}
                  failedLabel={messages.failed}
                  retryLabel={messages.retry}
                />
              </li>
            ))}
          </ul>
          <Arrows index={index} count={count} messages={messages} onGo={select} />
          {count > 0 ? (
            <span className={look.expand}>
              <MediaButton ref={expandRef} label={messages.expand} icon={<IconFullscreen />} data-part="expand" aria-haspopup="dialog" onClick={() => setViewer(true)} />
            </span>
          ) : null}
          {count > 1 ? (
            <span aria-hidden="true" data-part="counter" className={cx(look.counter, mediaPill)}>
              {counter}
            </span>
          ) : null}
          <span aria-hidden="true" data-part="ring" className={edgeRing} />
        </div>
      </div>
      {count > 1 && count <= MAX_DOTS ? (
        <span aria-hidden="true" data-part="dots" className={look.dots}>
          {photos.map((photo, i) => (
            <span key={photo.src} data-current={i === index ? '' : undefined} className={look.dot} />
          ))}
        </span>
      ) : null}
      {/* The open viewer hides the page from assistive technology, but not an element with aria-live. */}
      <span role="status" aria-live="polite" data-part="announcer" className="sr-only">
        {spoken}
      </span>
      <Viewer
        open={open}
        onClose={() => setViewer(false)}
        title={title}
        photos={photos}
        altOf={altOf}
        shownOf={shownOf}
        counter={counter}
        messages={messages}
        index={index}
        onSelect={select}
        onSwipe={swipe}
        axes={axes}
        origin={expandRef}
        tap={tap}
      />
    </div>
  )
}
