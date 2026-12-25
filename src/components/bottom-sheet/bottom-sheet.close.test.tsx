// The tests of the drag of a simple sheet: the action sheet of a menu (menu/action-sheet-close) and a dialog on a phone
// (dialog/phone-close). jsdom has no layout: the sheet is 300 px high on a screen of 768 px. The close line is at 225 px.
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useRef, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { contract } from '@monorithm/react/test/contract'
import { SLOP, useCloseDrag } from './bottom-sheet.close'

const log: string[] = []
const HEIGHT = 300

/** A sheet with two buttons. `keep`: the app keeps the sheet open. */
function Sheet({ keep = false, form = true }: { keep?: boolean; form?: boolean }) {
  const [open, setOpen] = useState(true)
  const surface = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const drag = useCloseDrag({
    open,
    sheet: form,
    surface,
    scrim,
    onRelease: () => log.push('release'),
    onClose: () => {
      log.push('close')
      if (!keep) setOpen(false)
    },
    onStay: () => log.push('stay'),
  })
  if (!open) return null
  return (
    <>
      <div ref={scrim} data-testid="scrim" />
      <div ref={surface} data-testid="sheet" {...drag}>
        <button type="button" onClick={() => log.push('click')}>
          Edit
        </button>
      </div>
    </>
  )
}

const sheet = () => screen.getByTestId('sheet')
const scrim = () => screen.getByTestId('scrim')
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const send = (type: 'pointermove' | 'pointerup' | 'pointercancel', clientY: number) =>
  act(() => void window.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'touch', clientX: 100, clientY })))
const down = (el: Element, clientY: number) => fireEvent.pointerDown(el, { pointerId: 1, clientX: 100, clientY, isPrimary: true, button: 0, pointerType: 'touch' })
/** A drag from y = 500 to each value, 16 ms apart, then a pause and the release. */
function drag(el: Element, ys: number[], pause = 100) {
  down(el, 500)
  for (const y of ys) {
    advance(16)
    send('pointermove', y)
  }
  advance(pause)
  send('pointerup', ys.at(-1) ?? 500)
}

beforeEach(() => {
  log.length = 0
  vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame'] })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(HEIGHT)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('The drag of a simple sheet', () => {
  it('bottom-sheet/slop: the slop is the slop of the Bottom sheet', () => {
    expect(contract('bottom-sheet').geometry['drag.slop']).toEqual({ value: SLOP, unit: 'px' })
  })

  it('menu/action-sheet-close and dialog/phone-close: the sheet follows the finger from the slop, and the scrim follows the sheet', () => {
    render(<Sheet />)
    down(sheet(), 500)
    send('pointermove', 505)
    expect(sheet().hasAttribute('data-moving')).toBe(false)
    send('pointermove', 568)
    expect(sheet().style.translate).toBe('0px 60px')
    expect(sheet().hasAttribute('data-moving')).toBe(true)
    expect(scrim().hasAttribute('data-moving')).toBe(true)
    expect(Number(scrim().style.opacity)).toBeCloseTo(0.8, 5)
    // A drag up does not move the sheet above its place.
    send('pointermove', 420)
    expect(sheet().style.translate).toBe('0px')
    send('pointerup', 420)
    advance(600)
    expect(sheet().style.translate).toBe('')
    expect(scrim().style.opacity).toBe('')
    expect(sheet().hasAttribute('data-moving')).toBe(false)
    expect(log).toEqual([])
  })

  it('menu/action-sheet-close and dialog/phone-close: a release below the close line closes the sheet; a shorter drag does not', () => {
    render(<Sheet />)
    drag(sheet(), [510, 540, 570])
    advance(600)
    expect(log).toEqual([])
    drag(sheet(), [510, 560, 590])
    // The exit starts at the release, and the sheet closes at its end.
    expect(log).toEqual(['release'])
    advance(16)
    expect(screen.queryByTestId('sheet')).not.toBeNull()
    advance(700)
    expect(log).toEqual(['release', 'close'])
    expect(screen.queryByTestId('sheet')).toBeNull()
  })

  it('menu/action-sheet-close and dialog/phone-close: a fling down closes the sheet from a short distance', () => {
    render(<Sheet />)
    drag(sheet(), [510, 522, 534, 546], 0)
    advance(700)
    expect(log).toEqual(['release', 'close'])
  })

  it('menu/action-sheet-close: a drag that starts on an item does not operate the item; a tap operates it', () => {
    render(<Sheet />)
    const edit = screen.getByRole('button', { name: 'Edit' })
    drag(edit, [512, 530])
    fireEvent.click(edit)
    expect(log).toEqual([])
    act(() => void vi.advanceTimersByTime(600))
    vi.useRealTimers()
    return new Promise((resolve) => setTimeout(resolve, 5)).then(() => {
      down(edit, 500)
      send('pointerup', 500)
      fireEvent.click(edit)
      expect(log).toEqual(['click'])
    })
  })

  it('dialog/phone-close: if the app keeps the sheet open, the sheet comes back and can close again', () => {
    render(<Sheet keep />)
    for (let i = 0; i < 2; i += 1) {
      drag(sheet(), [510, 560, 620])
      advance(1400)
      expect(sheet().style.translate).toBe('')
    }
    expect(log).toEqual(['release', 'close', 'stay', 'release', 'close', 'stay'])
  })

  it('dialog/phone-close: a touch stops the exit, and the sheet can stay open', () => {
    render(<Sheet />)
    drag(sheet(), [510, 560, 590])
    advance(32)
    down(sheet(), 590)
    expect(log).toEqual(['release', 'stay'])
    send('pointermove', 500)
    advance(100)
    send('pointerup', 500)
    advance(700)
    expect(log).toEqual(['release', 'stay'])
    expect(sheet().style.translate).toBe('')
  })

  it('dialog/phone-close: a content that is higher than the screen scrolls to its top first', () => {
    render(<Sheet />)
    let top = 40
    Object.defineProperties(sheet(), {
      scrollTop: { configurable: true, get: () => top, set: (v: number) => (top = v) },
      scrollHeight: { configurable: true, value: 900 },
      clientHeight: { configurable: true, value: HEIGHT },
    })
    down(sheet(), 500)
    send('pointermove', 538)
    expect(top).toBe(10)
    expect(sheet().style.translate).toBe('')
    send('pointermove', 568)
    expect(top).toBe(0)
    expect(sheet().style.translate).toBe('0px 20px')
    send('pointercancel', 568)
    advance(600)
    expect(sheet().style.translate).toBe('')
    expect(log).toEqual([])
  })

  it('dialog/tablet: a dialog in the center of the window has no drag', () => {
    render(<Sheet form={false} />)
    drag(sheet(), [510, 560, 620])
    advance(700)
    expect(log).toEqual([])
    expect(sheet().style.translate).toBe('')
  })
})
