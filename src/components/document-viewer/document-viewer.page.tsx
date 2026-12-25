// One page of the Document viewer (contract: ir/contracts/document-viewer.json, document-viewer/pages): an image, or an
// element that the app renders. The component has no renderer for PDF files.
import { type CSSProperties, memo, type ReactNode, useRef, useState } from 'react'
import { IconError } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { Button } from '../button/button'
import { useImagePhase } from '../image-frame/image-frame.phase'
import { Spinner } from '../progress/progress.spinner'
import * as look from './document-viewer.variants'

interface ImagePage {
  /** The address of the image of the page. */
  src: string
  /** The text of the page, or a short description. The viewer puts the position before it. */
  alt?: string
  /** The size of the image, in px. With it, the page has its place before it loads (document-viewer/loading). */
  width?: number
  height?: number
  render?: undefined
  label?: undefined
}
interface RenderedPage {
  /**
   * The element of the page, for example the output of a PDF renderer. At 100 %, it has the width of the page, and the zoom
   * makes it larger. An element with pixels has more details at a high zoom if its own resolution is 2 or 3 times larger.
   */
  render: ReactNode
  /** The name of the page. The viewer puts the position before it. */
  label?: string
  src?: undefined
  alt?: undefined
  width?: undefined
  height?: undefined
}
export type DocumentViewerPage = ImagePage | RenderedPage

/** document-viewer/failed: the message of a document or of a page. */
export function Failed({ text, retry, onRetry }: { text: string; retry: string; onRetry?: () => void }) {
  return (
    <span data-part="message" className={look.message}>
      <IconError className={look.sign} />
      <span>{text}</span>
      {onRetry ? (
        <Button size="sm" variant="outline" onClick={onRetry}>
          {retry}
        </Button>
      ) : null}
    </span>
  )
}

export interface PageProps {
  page: DocumentViewerPage
  /** The position, and the text of the app. */
  name: string
  first: boolean
  failed: string
  retry: string
  /** Called at Try again, before the action goes away: the focus must stay in the viewer. */
  onRetry: () => void
}

function ImageOfPage({ page, name, first, failed, retry, onRetry }: PageProps & { page: ImagePage }) {
  const ref = useRef<HTMLImageElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [phase, settle] = useImagePhase(ref, `${page.src} ${attempt}`)
  const ratio = page.width && page.height ? ({ '--page-ratio': `${page.width} / ${page.height}` } as CSSProperties) : undefined
  if (phase === 'failed')
    return (
      <div data-part="page" data-phase={phase} role="group" aria-label={name} style={ratio} className={look.page}>
        <Failed
          text={failed}
          retry={retry}
          onRetry={() => {
            onRetry()
            setAttempt((n) => n + 1)
          }}
        />
      </div>
    )
  return (
    <div data-part="page" data-phase={phase} style={ratio} className={look.page}>
      <img
        key={attempt}
        ref={ref}
        src={page.src}
        alt={name}
        width={page.width}
        height={page.height}
        loading={first ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => settle('loaded')}
        onError={() => settle('failed')}
        className={look.image}
      />
      {phase === 'loading' ? (
        <span className={look.message}>
          <Spinner label={null} />
        </span>
      ) : null}
    </div>
  )
}

/** A change of the zoom does not render the pages again: the area holds the zoom. */
export const Page = memo(function Page({ page, ...props }: PageProps) {
  if (page.src !== undefined) return <ImageOfPage page={page} {...props} />
  return (
    <div data-part="page" role="group" aria-label={props.name} className={cx(look.page, look.pageRendered)}>
      {/* document-viewer/direction: the text of the page gives its direction, not the layout of the app. */}
      <div dir="auto" className={look.rendered}>
        {page.render}
      </div>
    </div>
  )
})
