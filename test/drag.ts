// A drag of a finger for the tests in jsdom.
import { act } from '@testing-library/react'

/**
 * Sends a pointer down at the first position (clientY), a move to each next position, and a pointer up at the last one. The
 * events have a time of 16 ms between them, as on a screen. Without it, the time comes from the speed of the computer, and
 * irregular times can give a velocity in the opposite direction.
 */
export function dragAt(element: Element, positions: readonly number[]): void {
  const start = performance.now() - 16 * (positions.length + 1)
  const send = (type: string, target: EventTarget, clientY: number | undefined, step: number) => {
    const event = new PointerEvent(type, { pointerId: 1, isPrimary: true, button: 0, clientX: 100, clientY, bubbles: true, cancelable: true })
    Object.defineProperty(event, 'timeStamp', { value: start + 16 * step })
    act(() => void target.dispatchEvent(event))
  }
  send('pointerdown', element, positions[0], 0)
  for (const [i, clientY] of positions.slice(1).entries()) send('pointermove', window, clientY, i + 1)
  send('pointerup', window, positions.at(-1), positions.length)
}
