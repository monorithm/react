// The height of the screen keyboard: the part of the window that the visual viewport does not show. The bar at the
// bottom edge moves up by this height (action-bar/keyboard-inset).
import { useEffect, useState } from 'react'

export function useKeyboardInset(enabled: boolean): number {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!enabled || !viewport) return
    const read = () => {
      // A zoom of the page also makes the visual viewport smaller. It is not a keyboard.
      const hidden = viewport.scale > 1 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop
      setInset(Math.max(0, Math.round(hidden)))
    }
    read()
    viewport.addEventListener('resize', read)
    viewport.addEventListener('scroll', read)
    return () => {
      viewport.removeEventListener('resize', read)
      viewport.removeEventListener('scroll', read)
    }
  }, [enabled])
  return enabled ? inset : 0
}
