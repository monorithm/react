// The drag of a simple sheet: the action sheet of a menu, and a dialog on a phone. The sheet is as high as its content, and
// it has one position. A drag down closes it, with the engine and the values of the Bottom sheet (bottom-sheet.drag.ts).
import { type MouseEvent, type PointerEvent, type RefObject, useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { prefersReducedMotion } from '@monorithm/react/lib/reduced-motion'
import { SheetDrag, type SheetHost } from './bottom-sheet.drag'

/** A drag starts after 8 px (the geometry drag.slop of the Bottom sheet). The CSS has this value only in a Bottom sheet. */
export const SLOP = 8

interface CloseDrag {
  open: boolean
  /** false: the overlay is not a sheet now, for example a dialog in the center of a large window. */
  sheet?: boolean
  /** The sheet, at the bottom edge of the screen. It scrolls when its content is higher than the screen. */
  surface: RefObject<HTMLElement | null>
  scrim: RefObject<HTMLElement | null>
  /** Called at the release that closes the sheet: the first frame of the exit. */
  onRelease: () => void
  /** Called at the end of the exit. If the app keeps the sheet open, the sheet comes back. */
  onClose: () => void
  /** Called when the sheet stays open after `onRelease`: the app keeps it open, or the user stops its motion. */
  onStay: () => void
}

/**
 * The handlers of the sheet. They write the position to the elements, thus a frame of the drag does not render. During a
 * motion, the two elements have the attribute data-moving: then no transition applies.
 */
export function useCloseDrag(options: CloseDrag) {
  const latest = useRef(options)
  latest.current = options
  const engineRef = useRef<SheetDrag | null>(null)
  if (!engineRef.current) {
    const surface = () => latest.current.surface.current
    const height = () => surface()?.offsetHeight ?? 0
    const enabled = () => latest.current.open && latest.current.sheet !== false && height() > 0
    const host: SheetHost = {
      sheet: surface,
      content: surface,
      points: () => [{ name: 'half', x: height() }],
      snap: () => 'half',
      closable: () => true,
      enabled,
      reduced: () => prefersReducedMotion(surface()),
      slop: () => SLOP,
      shown: () => window.innerHeight - (surface() as HTMLElement).getBoundingClientRect().top,
      paint: (x) => {
        const sheet = surface()
        const scrim = latest.current.scrim.current
        for (const el of [sheet, scrim]) el?.toggleAttribute('data-moving', x !== null)
        if (sheet) sheet.style.translate = x === null ? '' : `0 ${height() - x}px`
        if (scrim) scrim.style.opacity = x === null ? '' : String(Math.min(1, x / height()))
      },
      dragStart: () => {},
      select: () => {},
      contact: () => {},
      closeStart: () => latest.current.onRelease(),
      closeEnd: () => {
        flushSync(() => latest.current.onClose())
        return !enabled()
      },
      stay: () => latest.current.onStay(),
    }
    engineRef.current = new SheetDrag(() => host)
  }
  const engine = engineRef.current
  useEffect(() => () => engine.reset(), [engine])
  useEffect(() => {
    if (!options.open) engine.reset()
  }, [options.open, engine])
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => engine.pointerDown(event, 'content'),
    onClickCapture: (event: MouseEvent<HTMLElement>) => engine.clickCapture(event),
  }
}
