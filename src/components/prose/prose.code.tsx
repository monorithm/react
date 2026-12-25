// A code block of a saved text (prose/code). Its lines do not wrap. When it is wider than the text, it is a stop of Tab.
// Thus the arrow keys scroll it.
import { useEffect, useRef, useState } from 'react'
import { FOCUS } from '@monorithm/react/lib/row'

export function ProseCode({ text, label }: { text: string; label: string }) {
  const box = useRef<HTMLPreElement>(null)
  const [scrolls, setScrolls] = useState(false)
  useEffect(() => {
    const element = box.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setScrolls(element.scrollWidth > element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [text])
  return (
    // prose/direction: code goes from left to right, also in a right-to-left text.
    <pre ref={box} dir="ltr" className={FOCUS} {...(scrolls ? { tabIndex: 0, role: 'region', 'aria-label': label } : {})}>
      <code>{text}</code>
    </pre>
  )
}
