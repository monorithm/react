// The content of the open Document viewer: the header, and the area with the pages. It comes with each open, thus the zoom
// and the position start again.
import { Dialog } from '@base-ui/react/dialog'
import { type KeyboardEvent, type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { IconClose, IconDownload, IconMinus, IconPlus, IconShare } from '@monorithm/react/icons'
import { FileName, TextScale } from '../document-row/document-row.name'
import { MAX_ZOOM } from '../gallery/gallery.zoom'
import { IconButton } from '../icon-button/icon-button'
import { mediaPill } from '../image-frame/image-frame.on-media'
import { Spinner } from '../progress/progress.spinner'
import { type DocumentViewerPage, Failed, Page } from './document-viewer.page'
import { usePosition } from './document-viewer.position'
import type { DocumentViewerMessages } from './document-viewer.messages'
import * as look from './document-viewer.variants'
import { PageZoom } from './document-viewer.zoom'

/** A field of a rendered page keeps its keys. */
const FIELDS = 'input, textarea, select, [contenteditable]'

export interface ContentProps {
  name: string
  pages?: readonly DocumentViewerPage[]
  failed?: boolean
  onRetry?: () => void
  onDownload?: () => void
  onShare?: () => void
  onClose: () => void
  messages: DocumentViewerMessages
  locale?: Intl.LocalesArgument
  /** The area gets the focus at the open. */
  areaRef: RefObject<HTMLDivElement | null>
}

export function ViewerContent({ name, pages = [], failed = false, onRetry, onDownload, onShare, onClose, messages, locale, areaRef }: ContentProps) {
  const count = failed ? 0 : pages.length
  // document-viewer/form: the header has a different sequence in the full screen, and the Tab key follows it.
  const narrow = useMediaQuery(media.belowTablet)
  const [scale, setScale] = useState(1)
  const [zoom] = useState(() => new PageZoom(() => areaRef.current, setScale))
  /** The result of the last key or action, for assistive technology. */
  const [spoken, setSpoken] = useState('')
  // document-viewer/keys: the text goes away with a different scroll. Thus a key that comes back to the same page changes
  // the text, and assistive technology tells the position again.
  const { index, onScroll, onScrollEnd, onTake, go } = usePosition(areaRef, count, () => setSpoken(''))

  useEffect(() => (areaRef.current ? zoom.listen(areaRef.current) : undefined), [zoom, areaRef])
  // An action with the focus can go away, for example when the user turns the device and the header changes its form.
  const contentRef = useRef<HTMLDivElement>(null)
  useKeptFocus(contentRef, () => areaRef.current)

  const digits = new Intl.NumberFormat(locale)
  const percent = (value: number) => new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
  const counter = count ? messages.counter(digits.format(index + 1), digits.format(count)) : null
  // document-viewer/save: if the app gives only one of the two actions, it shows in each form.
  const share = onShare && (narrow || !onDownload)
  // document-viewer/failed: Try again goes away at the press, thus the area gets the focus.
  const keepFocus = useCallback(() => areaRef.current?.focus({ preventScroll: true }), [areaRef])
  /** A new zoom moves the pages, thus the next key counts from the page that shows. */
  const changeZoom = (change: () => number) => {
    onTake()
    setSpoken(percent(change()))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // React also gives the keys of a portal that opened from a page. They are not for the viewer.
    if (!(event.target instanceof Element) || !event.currentTarget.contains(event.target) || event.target.closest(FIELDS)) return
    if (!count || event.ctrlKey || event.metaKey || event.altKey) return
    const step = event.key === 'PageDown' ? 1 : event.key === 'PageUp' ? -1 : null
    const change = event.key === '+' || event.key === '=' ? zoom.up : event.key === '-' ? zoom.down : event.key === '0' ? zoom.reset : null
    if (step) {
      const to = go(step)
      // At the first and at the last page, the browser scrolls the rest of the page.
      if (to === null) return
      setSpoken(messages.page(to + 1, count))
    } else if (change) changeZoom(change)
    else return onTake()
    event.preventDefault()
  }

  const close = <IconButton label={messages.close} icon={<IconClose />} data-part="close" onClick={onClose} />

  return (
    // The keys operate from each control of the viewer.
    <div ref={contentRef} className="contents" onKeyDown={onKeyDown}>
      <div data-part="header" className={look.header}>
        {narrow ? close : null}
        <Dialog.Title className={cx(look.title, narrow && !onShare && !onDownload && look.titleAtEdge)}>
          <TextScale contentClass="block">
            <FileName name={name} />
          </TextScale>
        </Dialog.Title>
        {counter && !narrow ? (
          // Assistive technology gets the position from the name of each page.
          <span aria-hidden="true" data-part="counter" className={look.counter}>
            {counter}
          </span>
        ) : null}
        <span data-part="zoom" className={look.zoom}>
          <IconButton label={messages.zoomOut} icon={<IconMinus />} disabled={!count || scale <= 1} onClick={() => changeZoom(zoom.down)} />
          <span data-part="percent" className={look.percent}>
            {percent(scale)}
          </span>
          <IconButton label={messages.zoomIn} icon={<IconPlus />} disabled={!count || scale >= MAX_ZOOM} onClick={() => changeZoom(zoom.up)} />
        </span>
        {share ? (
          <IconButton label={messages.share} icon={<IconShare />} data-part="share" onClick={onShare} />
        ) : onDownload ? (
          <IconButton label={messages.download} icon={<IconDownload />} data-part="download" onClick={onDownload} />
        ) : null}
        {narrow ? null : close}
      </div>
      <div className={look.body}>
        <div
          ref={areaRef}
          role="group"
          aria-label={messages.pages}
          // document-viewer/keys: the arrow keys scroll the area, thus it has the focus.
          tabIndex={0}
          data-part="pages"
          onScroll={onScroll}
          onScrollEnd={onScrollEnd}
          onWheel={onTake}
          onPointerDown={onTake}
          className={look.area}
        >
          {failed ? (
            <Failed
              text={messages.failed}
              retry={messages.retry}
              onRetry={
                onRetry &&
                (() => {
                  keepFocus()
                  onRetry()
                })
              }
            />
          ) : count ? (
            <ol role="list" className={look.pages}>
              {pages.map((page, i) => {
                const own = page.src === undefined ? page.label : page.alt
                const position = messages.page(i + 1, count)
                return (
                  <li key={`${i} ${page.src}`} className="flex">
                    <Page page={page} name={own ? `${position}, ${own}` : position} first={i === 0} failed={messages.pageFailed} retry={messages.retry} onRetry={keepFocus} />
                  </li>
                )
              })}
            </ol>
          ) : (
            <span data-part="message" className={look.message}>
              <Spinner label={messages.loading} />
            </span>
          )}
        </div>
        {counter && narrow ? (
          <span className={look.counterPlace}>
            <span aria-hidden="true" data-part="counter" className={cx(mediaPill, look.counterEdge)}>
              {counter}
            </span>
          </span>
        ) : null}
      </div>
      <span role="status" data-part="spoken" className="sr-only">
        {failed ? messages.failed : spoken}
      </span>
    </div>
  )
}
