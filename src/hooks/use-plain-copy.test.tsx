import { render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePlainCopy } from './use-plain-copy'

function Box({ text }: { text: string }) {
  const box = useRef<HTMLParagraphElement>(null)
  usePlainCopy(box)
  return <p ref={box}>{text}</p>
}
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
const texts = () => [...document.querySelectorAll('p')].map((box) => box.textContent)
/** Selects from the start of an element to the end of a different one, and copies. The event goes to the start, as in a browser. */
function copy(from: Element, to: Element) {
  const selection = document.getSelection() as Selection
  selection.setBaseAndExtent(from, 0, to, to.childNodes.length)
  const event = new Event('copy', { bubbles: true })
  from.dispatchEvent(event)
  return event
}

// jsdom tells that a selection contains each node after its start. A browser also examines its end.
beforeEach(() => {
  vi.spyOn(Selection.prototype, 'containsNode').mockImplementation(function (this: Selection, node) {
    return this.getRangeAt(0).intersectsNode(node)
  })
})
afterEach(() => {
  document.getSelection()?.removeAllRanges()
  vi.restoreAllMocks()
})

describe('usePlainCopy', () => {
  it('gives the copy the hyphen when the selection starts before the boxes, and the page has the true minus sign in the next frame', async () => {
    render(
      <>
        <h1>Sales 7 {'\u2212'} 5</h1>
        <Box text={'\u22125 (\u22123%)'} />
        <Box text={'7 \u2212 5'} />
        <Box text={'\u20ac 4,00\u2212'} />
        <Box text={'\u22129'} />
      </>,
    )
    const [title, boxes] = [screen.getByRole('heading'), [...document.querySelectorAll('p')]]
    // The browser makes the copy itself, directly after the event.
    expect(copy(title, boxes[2] as Element).defaultPrevented).toBe(false)
    expect([title.textContent, ...texts()]).toEqual(['Sales 7 \u2212 5', '-5 (-3%)', '7 \u2212 5', '\u20ac 4,00-', '\u22129'])
    expect(String(document.getSelection())).toContain('-5 (-3%)')
    await frame()
    expect(texts()).toEqual(['\u22125 (\u22123%)', '7 \u2212 5', '\u20ac 4,00\u2212', '\u22129'])
  })

  it('changes no text and waits for no frame, when the selected part of the boxes has no true minus sign', () => {
    render(
      <>
        <h1>{'\u22128'}</h1>
        <Box text="5" />
        <Box text={'\u22125'} />
      </>,
    )
    const next = vi.spyOn(window, 'requestAnimationFrame')
    copy(screen.getByRole('heading'), document.querySelector('p') as Element)
    expect(next).not.toHaveBeenCalled()
    expect([screen.getByRole('heading').textContent, ...texts()]).toEqual(['\u22128', '5', '\u22125'])
  })

  it('serves a box in the page of a frame, with the selection and the next frame of that page', () => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    const page = frame.contentDocument as Document
    const view = page.defaultView as Window
    const frames: FrameRequestCallback[] = []
    view.requestAnimationFrame = (run) => frames.push(run)
    const { unmount } = render(<>{createPortal(<Box text={'\u22125'} />, page.body)}</>)
    const box = page.querySelector('p') as Element
    const selection = page.getSelection() as Selection
    vi.spyOn(selection, 'containsNode').mockReturnValue(true)
    selection.selectAllChildren(page.body)
    page.body.dispatchEvent(new Event('copy', { bubbles: true }))
    expect(box.textContent).toBe('-5')
    // The first window can be minimized. It then has no frames.
    for (const run of frames) run(0)
    expect(box.textContent).toBe('\u22125')
    unmount()
    frame.remove()
  })

  it('serves fifty boxes with one listener, and one copy reads only the selected boxes', async () => {
    const add = vi.spyOn(document, 'addEventListener')
    const remove = vi.spyOn(document, 'removeEventListener')
    const { unmount } = render(Array.from({ length: 50 }, (_, i) => <Box key={i} text={`\u2212${i}`} />))
    const own = (spy: typeof add) => spy.mock.calls.filter(([type]) => type === 'copy').length
    expect(own(add)).toBe(1)
    const boxes = [...document.querySelectorAll('p')]
    const walk = vi.spyOn(document, 'createTreeWalker')
    copy(boxes[10] as Element, boxes[12] as Element)
    expect(walk).toHaveBeenCalledTimes(3)
    expect(texts().filter((text) => text?.includes('-'))).toEqual(['-10', '-11', '-12'])
    await frame()
    unmount()
    expect(own(remove)).toBe(1)
  })
})
