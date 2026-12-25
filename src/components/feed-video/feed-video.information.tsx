// The information of a post on its shade (feed-video/scrim): the author, the text, and the links. A long text scrolls below
// the top row, thus the author and the end of the text are always available (feed-video/layout).
import { type MouseEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { information, informationContent } from './feed-video.variants'

export interface InformationProps {
  /** The name of a long text for assistive technology. It takes the focus, because the arrow keys scroll it. */
  label: string
  children: ReactNode
  /** A press on the text is a press on the picture. */
  onClick: () => void
}

const CONTROL = 'a,button,input,select,textarea,[role=button],[role=link]'

export function Information({ label, children, onClick }: InformationProps) {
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
    if (!control || !event.currentTarget.contains(control)) onClick()
  }
  const scroller = long ? { role: 'group', 'aria-label': label, tabIndex: 0, 'data-long': '', onClick: press } : undefined
  return (
    <div data-part="information" className={information}>
      <div ref={content} {...scroller} className={informationContent}>
        {children}
      </div>
    </div>
  )
}
