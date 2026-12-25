// The height of the screen keyboard: the part of the window that the visual viewport does not show. The bar at the
// bottom edge moves up by this height (action-bar/keyboard-inset).
import { useEffect, useState } from 'react'

/** The geometry bar.min-window-height: with less height, the bar is at the end of the content (action-bar/bottom). */
export const MIN_HEIGHT = 320

export interface Keyboard {
  /** The height of the window that the keyboard covers, in pixels. */
  height: number
  /** The keyboard leaves less than 320 px of the window. A media query does not know the keyboard. */
  isLow: boolean
}
const NONE: Keyboard = { height: 0, isLow: false }

export function useKeyboardInset(enabled: boolean): Keyboard {
  const [keyboard, setKeyboard] = useState(NONE)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!enabled || !viewport) return
    const read = () => {
      // A zoom of the page also makes the visual viewport smaller. It is not a keyboard.
      const hidden = viewport.scale > 1 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop
      const height = Math.max(0, Math.round(hidden))
      const isLow = height > 0 && window.innerHeight - height < MIN_HEIGHT
      setKeyboard((before) => (before.height === height && before.isLow === isLow ? before : { height, isLow }))
    }
    read()
    viewport.addEventListener('resize', read)
    viewport.addEventListener('scroll', read)
    return () => {
      viewport.removeEventListener('resize', read)
      viewport.removeEventListener('scroll', read)
    }
  }, [enabled])
  return enabled ? keyboard : NONE
}
