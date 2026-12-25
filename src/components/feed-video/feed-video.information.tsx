// The information of a post on its shade (feed-video/scrim): the author, the text, and the links. A long text scrolls below
// the top row, thus the author and the end of the text are always available (feed-video/layout).
import { type MouseEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { cx } from '@monorithm/react/lib/cx'
import { information, informationContent, informationShade } from './feed-video.variants'

export interface InformationProps {
  /** False when a shade is behind the complete picture. */
  shade: boolean
  /** The name of a long text for assistive technology. It takes the focus, because the arrow keys scroll it. */
  label: string
  children: ReactNode
  /** A press on the text is a press on the picture. */
  onClick: () => void
}

/** The elements that keep a press. The classes top and information have the same list. */
const CONTROL = 'a,button,input,select,textarea,summary,label,[tabindex],[contenteditable]'

export function Information({ shade, label, children, onClick }: InformationProps) {
  const content = useRef<HTMLDivElement>(null)
  /** The content is higher than its space. Only then it takes a press and the focus, because the user must scroll it. */
  const [long, setLong] = useState(false)
  useLayoutEffect(() => {
    const el = content.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setLong(el.scrollHeight > el.clientHeight + 1))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const press = (event: MouseEvent<HTMLDivElement>) => {
    const control = event.target instanceof Element ? event.target.closest(CONTROL) : null
    // The text itself takes the focus, but it is not a control.
    if (!control || control === event.currentTarget || !event.currentTarget.contains(control)) onClick()
  }
  const scroller = long ? { role: 'group', 'aria-label': label, tabIndex: 0, 'data-long': '', onClick: press } : undefined
  return (
    <div data-part="information" className={cx(information, shade && informationShade)}>
      <div ref={content} {...scroller} className={informationContent}>
        {children}
      </div>
    </div>
  )
}
