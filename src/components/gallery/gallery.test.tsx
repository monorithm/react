// The tests of the Gallery. Each name starts with the id of a clause of ir/contracts/gallery.json. The swipe, the pinch,
// and the layout are in the browser test, because this test document has no layout.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { tokens } from '@monorithm/react/tokens/values'
import { Gallery, type GalleryProps } from './gallery'
import { ZoomEngine } from './gallery.gesture'
import { band, fit, MAX_ZOOM, REST, settle, stepDown, stepUp, stretch, zoomAt } from './gallery.zoom'

const contract = loadContract('gallery')
const part = (name: string, root: ParentNode = document) => root.querySelector(`[data-part="${name}"]`) as HTMLElement | null
const parts = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)]
const photos = (count: number, alt?: (i: number) => string | undefined) => Array.from({ length: count }, (_, i) => ({ src: `https://media.test/${i + 1}.jpg`, alt: alt?.(i) }))

afterEach(() => vi.unstubAllGlobals())

function setup(props: Partial<GalleryProps> = {}) {
  const moments: MomentEvent[] = []
  const changes: number[] = []
  const view = render(
    <MomentProvider onMoment={(m) => moments.push(m)}>
      <Gallery title="Travel bag" photos={photos(6)} locale="en" onIndexChange={(i) => changes.push(i)} {...props} />
    </MomentProvider>,
  )
  return { ...view, changes, sent: () => moments.filter((m) => m.source === 'gallery').map((m) => m.moment) }
}
const current = () => parts('thumbnail').findIndex((t) => t.getAttribute('aria-current') === 'true')
const spoken = () => part('announcer')?.textContent
const button = (name: string) => screen.getByRole('button', { name })
const viewer = () => screen.queryByRole('dialog', { name: 'Travel bag' })
const openViewer = async () => {
  await userEvent.click(button('Open the full-screen viewer'))
  return screen.findByRole('dialog', { name: 'Travel bag' })
}

describe('Gallery', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'thumbnails', 'arrows', 'keys', 'swipe', 'dots', 'viewer', 'close', 'zoom', 'load', 'announce', 'target', 'direction', 'motion',
        'moment', 'no-direct-feedback', 'forced-colors',
      ].map((c) => `gallery/${c}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('gallery/role: a group with a name, and a list with the text of each photo', () => {
    setup({ photos: photos(3, (i) => (i === 1 ? 'Side with the zipper' : undefined)) })
    const group = screen.getByRole('group', { name: 'Travel bag' })
    expect(within(part('track', group) as HTMLElement).getAllByRole('listitem')).toHaveLength(3)
    expect(within(part('track', group) as HTMLElement).getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual([
      'Travel bag, photo 1 of 3',
      'Side with the zipper',
      'Travel bag, photo 3 of 3',
    ])
  })

  it('gallery/role: axe finds no violation in the gallery and in the viewer', async () => {
    const { container } = setup()
    expect(await violations(container)).toEqual([])
    expect(await violations(await openViewer())).toEqual([])
  })

  it('gallery/thumbnails: a thumbnail selects its photo, and assistive technology hears the current one', async () => {
    const { changes } = setup()
    expect([current(), parts('thumbnail').length]).toEqual([0, 6])
    await userEvent.click(button('Photo 4 of 6'))
    expect([current(), changes]).toEqual([3, [3]])
    expect(part('counter')?.textContent).toBe('4 / 6')
  })

  it('gallery/thumbnails: one photo has no thumbnails, no arrows, and no counter', () => {
    setup({ photos: photos(1) })
    expect([parts('thumbnail').length, part('previous'), part('next'), part('counter'), part('dots')]).toEqual([0, null, null, null, null])
  })

  it('a gallery with no photo has no control, and an open viewer closes when the app removes each photo', async () => {
    const gallery = (count: number) => <Gallery title="Travel bag" photos={photos(count)} locale="en" />
    const { rerender } = render(gallery(0))
    expect(screen.queryAllByRole('button')).toEqual([])
    rerender(gallery(2))
    await openViewer()
    rerender(gallery(0))
    await waitFor(() => expect(viewer()).toBeNull())
    // The viewer does not open again with the next photos.
    rerender(gallery(2))
    expect(viewer()).toBeNull()
  })

  it('gallery/arrows: an arrow goes to the photo at its side, and one is disabled at each end', async () => {
    setup({ photos: photos(3) })
    expect(button('Previous photo').getAttribute('aria-disabled')).toBe('true')
    await userEvent.click(button('Next photo'))
    expect([current(), button('Previous photo').getAttribute('aria-disabled')]).toEqual([1, 'false'])
    await userEvent.click(button('Next photo'))
    expect([current(), button('Next photo').getAttribute('aria-disabled')]).toEqual([2, 'true'])
    // A disabled arrow keeps the focus.
    expect(document.activeElement).toBe(button('Next photo'))
    await userEvent.click(button('Next photo'))
    expect(current()).toBe(2)
  })

  it('gallery/keys: the arrow keys move the photo, and the focus moves with it', async () => {
    setup()
    await userEvent.tab()
    expect(document.activeElement).toBe(button('Photo 1 of 6'))
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}{ArrowDown}')
    expect([current(), document.activeElement?.getAttribute('aria-label')]).toEqual([2, 'Photo 3 of 6'])
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}')
    expect(current()).toBe(0)
    // One stop of the Tab key for all the thumbnails, and one for the row of the photos.
    await userEvent.tab()
    expect(document.activeElement).toBe(part('track'))
    await userEvent.keyboard('{ArrowRight}{ArrowLeft}')
    expect([current(), document.activeElement]).toEqual([0, part('track')])
    await userEvent.tab()
    expect(document.activeElement).toBe(button('Previous photo'))
    await userEvent.keyboard('{ArrowRight}')
    expect([current(), document.activeElement?.getAttribute('aria-label')]).toEqual([1, 'Previous photo'])
  })

  it('gallery/keys: when the app removes the photo of the thumbnail with the focus, the focus goes to the current thumbnail', () => {
    const { rerender } = render(<Gallery title="Travel bag" photos={photos(3)} defaultIndex={2} />)
    button('Photo 3 of 3').focus()
    rerender(<Gallery title="Travel bag" photos={photos(2)} defaultIndex={2} />)
    expect(document.activeElement).toBe(button('Photo 2 of 2'))
  })

  it('gallery/direction: in right-to-left, the left arrow key goes to the next photo', async () => {
    setup()
    screen.getByRole('group', { name: 'Travel bag' }).style.direction = 'rtl'
    button('Photo 1 of 6').focus()
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowRight}')
    expect(current()).toBe(1)
  })

  it('gallery/dots: six dots at most, then only the counter', () => {
    const { unmount } = setup({ defaultIndex: 2 })
    const dots = [...(part('dots')?.children ?? [])]
    expect([dots.length, dots.findIndex((d) => d.hasAttribute('data-current')), part('dots')?.getAttribute('aria-hidden')]).toEqual([6, 2, 'true'])
    unmount()
    setup({ photos: photos(7) })
    expect([part('dots'), part('counter')?.textContent]).toEqual([null, '1 / 7'])
  })

  it('gallery/dots: the counter has the digits of the locale', () => {
    setup({ locale: 'ar-EG', defaultIndex: 1 })
    expect(part('counter')?.textContent).toBe('\u0662 / \u0666')
  })

  it('gallery/viewer: a press on the photo opens the same photo, and a press on Try again does not', async () => {
    setup({ defaultIndex: 2 })
    const shown = parts('photo')[2] as HTMLElement
    act(() => shown.querySelector('img')?.dispatchEvent(new Event('error')))
    await userEvent.click(within(shown).getByRole('button', { name: 'Try again' }))
    expect(viewer()).toBeNull()
    await userEvent.click(shown)
    const dialog = await screen.findByRole('dialog', { name: 'Travel bag' })
    expect(part('viewer-counter', dialog)?.textContent).toBe('3 / 6')
    expect(dialog.getAttribute('data-theme')).toBe('dark')
    await waitFor(() => expect(document.activeElement).toBe(button('Close the full-screen viewer')))
  })

  it('gallery/viewer: a photo that cannot load has a message and Try again', async () => {
    setup()
    const dialog = await openViewer()
    act(() => dialog.querySelector('img')?.dispatchEvent(new Event('error')))
    expect(part('message', dialog)?.textContent).toBe('Cannot show the imageTry again')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Try again' }))
    expect(part('message', dialog)).toBeNull()
    // The action goes away. The focus stays in the viewer, thus the keys continue to operate.
    expect(document.activeElement).toBe(part('viewer-track', dialog))
    await userEvent.keyboard('{ArrowRight}')
    expect(part('viewer-counter', dialog)?.textContent).toBe('2 / 6')
  })

  it('gallery/close: Escape closes the viewer, the gallery has the last photo, and the focus goes back', async () => {
    setup()
    const dialog = await openViewer()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    expect(part('viewer-counter', dialog)?.textContent).toBe('3 / 6')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(viewer()).toBeNull())
    expect(current()).toBe(2)
    await waitFor(() => expect(document.activeElement).toBe(button('Open the full-screen viewer')))
  })

  it('gallery/close: Back closes the viewer', async () => {
    const watchers: { onclose: (() => void) | null; destroy: () => void }[] = []
    vi.stubGlobal(
      'CloseWatcher',
      class {
        onclose: (() => void) | null = null
        destroy = vi.fn()
        constructor() {
          watchers.push(this)
        }
      },
    )
    setup()
    await openViewer()
    act(() => watchers.at(-1)?.onclose?.())
    await waitFor(() => expect(viewer()).toBeNull())
    expect(watchers.at(-1)?.destroy).toHaveBeenCalled()
  })

  it('gallery/zoom: the actions and the keys change the zoom, and a different photo starts with no zoom', async () => {
    setup()
    const dialog = await openViewer()
    const scale = (i = 0) => dialog.querySelectorAll<HTMLElement>('[data-part="photo"]')[i]?.style.scale
    expect(within(dialog).getByRole('button', { name: 'Zoom out' }).getAttribute('aria-disabled')).toBe('true')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Zoom in' }))
    expect(scale()).toBe('1.5')
    await userEvent.keyboard('++++')
    expect([scale(), within(dialog).getByRole('button', { name: 'Zoom in' }).getAttribute('aria-disabled')]).toEqual(['4', 'true'])
    await userEvent.keyboard('-')
    expect(Number(scale())).toBeCloseTo(4 / 1.5)
    await userEvent.keyboard('{ArrowRight}')
    expect([scale(0), scale(1), part('viewer-track', dialog)?.hasAttribute('data-zoomed')]).toEqual(['', '', false])
  })

  it('gallery/zoom: a photo that the app changes also starts with no zoom', async () => {
    const gallery = (index: number) => <Gallery title="Travel bag" photos={photos(6)} index={index} locale="en" />
    const { rerender } = render(gallery(0))
    const dialog = await openViewer()
    const scales = () => [...dialog.querySelectorAll<HTMLElement>('[data-part="photo"]')].map((photo) => photo.style.scale).join('')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Zoom in' }))
    expect(scales()).toBe('1.5')
    rerender(gallery(1))
    expect([scales(), part('viewer-track', dialog)?.hasAttribute('data-zoomed')]).toEqual(['', false])
    expect(within(dialog).getByRole('button', { name: 'Zoom out' }).getAttribute('aria-disabled')).toBe('true')
    // The app can also give a new address for the same photo.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Zoom in' }))
    expect(scales()).toBe('1.5')
    rerender(<Gallery title="Travel bag" photos={photos(6).map(({ src }) => ({ src: `${src}?new` }))} index={1} locale="en" />)
    expect([scales(), part('viewer-track', dialog)?.hasAttribute('data-zoomed')]).toEqual(['', false])
    // The app removes the photo before the one with the zoom.
    rerender(gallery(1))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Zoom in' }))
    expect(scales()).toBe('1.5')
    rerender(<Gallery title="Travel bag" photos={photos(6).slice(1)} index={1} locale="en" />)
    expect([scales(), part('viewer-track', dialog)?.hasAttribute('data-zoomed')]).toEqual(['', false])
  })

  it('gallery/zoom: a new size of the stage keeps the photo in view, and an earlier press does not hold it', () => {
    const [stage, photo] = [document.createElement('div'), document.createElement('span')]
    let size = { width: 400, height: 760 }
    stage.getBoundingClientRect = () => new DOMRect(0, 0, size.width, size.height)
    const capture = vi.fn()
    stage.setPointerCapture = capture
    const natural = { width: 800, height: 1000 }
    const engine = new ZoomEngine({ stage: () => stage, photo: () => photo, natural: () => natural, slop: () => 8, change: () => {} })
    const at = (clientX: number) => ({ pointerId: 1, isPrimary: true, button: 0, clientX, clientY: 400, currentTarget: stage }) as unknown as ReactPointerEvent<HTMLElement>
    // A press with no zoom. The pointer moves, and the release goes to the bar.
    engine.onPointerDown(at(200))
    engine.onPointerMove(at(230))
    for (let i = 0; i < 3; i++) engine.stepUp()
    // The drag takes the pointer, thus each release comes to the row.
    engine.onPointerDown(at(10))
    for (const x of [30, 300, 390]) engine.onPointerMove(at(x))
    engine.onPointerUp(at(390))
    expect(capture).toHaveBeenCalledTimes(1)
    const before = engine.zoom
    size = { width: 760, height: 400 }
    engine.resize()
    expect(engine.zoom).toEqual(settle(before, fit(natural, size), size))
    expect(engine.zoom).not.toEqual(before)
    // With a finger on the photo, the photo stays below the finger.
    const held = engine.zoom
    engine.onPointerDown(at(200))
    size = { width: 300, height: 300 }
    engine.resize()
    expect(engine.zoom).toBe(held)
    engine.onPointerUp(at(200))
    // The user releases the mouse on the bar, and then moves it above the photo with no button.
    const mouse = (clientX: number, buttons: number) => Object.assign(at(clientX), { pointerType: 'mouse', buttons })
    engine.onPointerDown(mouse(100, 1))
    const zoom = engine.zoom
    for (const x of [120, 160, 200]) engine.onPointerMove(mouse(x, 0))
    expect(engine.zoom).toEqual(zoom)
  })

  it('gallery/zoom: the point below the finger does not move, and the photo stays in view', () => {
    const stage = { width: 400, height: 800 }
    // A photo of 4 : 5 is 400 x 500 px in the stage.
    const fitted = fit({ width: 800, height: 1000 }, stage)
    expect(fitted).toEqual({ width: 400, height: 500 })
    const zoom = zoomAt(REST, 2, { x: 100, y: 50 })
    expect(zoom).toEqual({ scale: 2, x: -100, y: -50 })
    // The photo is 800 x 1000 px: it can move 200 px and 100 px from the center.
    expect(settle({ scale: 2, x: -900, y: 300 }, fitted, stage)).toEqual({ scale: 2, x: -200, y: 100 })
    expect(settle({ scale: 0.4, x: 30, y: 30 }, fitted, stage)).toEqual({ scale: 1, x: 0, y: 0 })
    // Past a limit, the photo moves a third of the distance.
    expect(stretch({ scale: 2, x: -500, y: 0 }, fitted, stage)).toEqual({ scale: 2, x: -300, y: 0 })
    expect([band(5, 0, 2), band(1, 0, 2)]).toEqual([3, 1])
    expect([stepUp(3.5), stepDown(1.5), stepDown(3)]).toEqual([MAX_ZOOM, 1, 2])
  })

  it('gallery/load: only the first photo of a page loads immediately', () => {
    const { unmount } = setup({ first: true })
    const loading = () => [...(part('track')?.querySelectorAll('img') ?? [])].map((i) => i.getAttribute('loading'))
    expect(loading()).toEqual(['eager', 'lazy', 'lazy', 'lazy', 'lazy', 'lazy'])
    unmount()
    setup()
    expect(new Set(loading())).toEqual(new Set(['lazy']))
  })

  it('gallery/load: in the viewer, the photo of the gallery shows until the larger one is loaded', async () => {
    setup({ photos: [{ src: 'https://media.test/a-480.jpg', thumbnail: 'https://media.test/a-160.jpg', srcSet: 'https://media.test/a-480.jpg 480w, https://media.test/a-1920.jpg 1920w' }] })
    const placeholder = (dialog: HTMLElement) => dialog.querySelector('img[aria-hidden]')?.getAttribute('src')
    // The photo of the gallery did not load: the thumbnail is there.
    expect(placeholder(await openViewer())).toBe('https://media.test/a-160.jpg')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(viewer()).toBeNull())
    Object.defineProperties(part('image'), { complete: { value: true }, naturalWidth: { value: 960 }, currentSrc: { value: 'https://media.test/a-960.jpg' } })
    const dialog = await openViewer()
    expect(placeholder(dialog)).toBe('https://media.test/a-960.jpg')
    const images = () => [...dialog.querySelectorAll('img')]
    expect(images().map((i) => [i.getAttribute('sizes'), i.getAttribute('aria-hidden')])).toEqual([[null, 'true'], ['100vw', null]])
    act(() => images()[1]?.dispatchEvent(new Event('load')))
    expect(images()).toHaveLength(1)
  })

  it('gallery/announce: the text and the position of the new photo', async () => {
    setup({ photos: photos(3, (i) => (i === 1 ? 'Side with the zipper' : undefined)) })
    expect(spoken()).toBe('')
    await userEvent.click(button('Next photo'))
    expect(spoken()).toBe('Side with the zipper. Photo 2 of 3')
    await userEvent.click(button('Next photo'))
    expect(spoken()).toBe('Travel bag, photo 3 of 3')
  })

  it('gallery/announce: assistive technology hears the same photo again after a photo with no announcement', async () => {
    const gallery = (index: number) => <Gallery title="Travel bag" photos={photos(6)} index={index} locale="en" />
    const { rerender } = render(gallery(0))
    await userEvent.click(button('Next photo'))
    rerender(gallery(1))
    expect(spoken()).toBe('Travel bag, photo 2 of 6')
    // The app goes back. A live region tells a text only when it changes.
    rerender(gallery(0))
    expect(spoken()).toBe('')
    await userEvent.click(button('Next photo'))
    expect(spoken()).toBe('Travel bag, photo 2 of 6')
  })

  it('gallery/swipe: when the app keeps the old photo, the row goes back to it at the end of the scroll', () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    /** The scroll of a swipe to the second photo, and the scrolls that the gallery starts after it. */
    const swipe = (props: Partial<GalleryProps>) => {
      const { changes, unmount } = setup(props)
      const row = part('track') as HTMLElement
      const scrollTo = vi.fn()
      Object.defineProperties(row, { clientWidth: { value: 400 }, scrollTo: { value: scrollTo } })
      row.scrollLeft = 400
      fireEvent.scroll(row)
      const during = scrollTo.mock.calls.length
      act(() => void vi.advanceTimersByTime(1000))
      const calls = scrollTo.mock.calls.map(([to]) => to.left)
      unmount()
      return [changes, during, calls]
    }
    expect(swipe({ index: 0 })).toEqual([[1], 0, [0]])
    // A gallery that keeps its index stays at the new photo.
    expect(swipe({})).toEqual([[1], 0, []])
  })

  it('gallery/swipe: a new width of the row is not a swipe: Safari moves the row and tells it before the gallery puts it back', () => {
    const observers: (() => void)[] = []
    vi.stubGlobal('ResizeObserver', class {
      constructor(run: () => void) {
        observers.push(run)
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    })
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(844)
    onTestFinished(() => (vi.unstubAllGlobals(), width.mockRestore()))
    const { changes } = setup({ defaultIndex: 3 })
    const row = part('track') as HTMLElement
    const scrollTo = vi.fn()
    Object.defineProperty(row, 'scrollTo', { value: scrollTo })
    // Six photos of 844 px, at the fourth one. The window gets 390 px: the browser cuts the position to the new end.
    width.mockReturnValue(390)
    row.scrollLeft = 5 * 390
    fireEvent.scroll(row)
    expect([changes, current()]).toEqual([[], 3])
    act(() => observers.forEach((run) => run()))
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 3 * 390, behavior: 'instant' })
    // After that, a scroll is a swipe again.
    row.scrollLeft = 4 * 390
    fireEvent.scroll(row)
    expect(changes).toEqual([4])
  })

  it('gallery/swipe: a vertical wheel and a press of a mouse do not stop the scroll of an arrow', async () => {
    const { changes } = setup()
    const row = part('track') as HTMLElement
    Object.defineProperties(row, { clientWidth: { value: 400 }, scrollTo: { value: () => {} } })
    await userEvent.click(button('Next photo'))
    fireEvent.wheel(row, { deltaY: 4 })
    fireEvent.pointerDown(row, { pointerType: 'mouse' })
    row.scrollLeft = 100
    fireEvent.scroll(row)
    expect(changes).toEqual([1])
    // A horizontal wheel moves the row.
    fireEvent.wheel(row, { deltaX: -40 })
    fireEvent.scroll(row)
    expect(changes).toEqual([1, 0])
  })

  it('gallery/swipe: the app can hold the photo that shows', async () => {
    const { changes, rerender } = setup({ index: 1 })
    await userEvent.click(button('Next photo'))
    expect([changes, current()]).toEqual([[2], 1])
    rerender(<Gallery title="Travel bag" photos={photos(6)} index={9} />)
    expect(current()).toBe(5)
  })

  it('gallery/moment: select for a new photo, and open and close for the viewer', async () => {
    const { sent } = setup()
    await userEvent.click(button('Photo 2 of 6'))
    // The same photo again is not a new photo.
    await userEvent.click(button('Photo 2 of 6'))
    await openViewer()
    await userEvent.keyboard('{ArrowRight}{Escape}')
    await waitFor(() => expect(viewer()).toBeNull())
    expect(sent()).toEqual(['select', 'open', 'select', 'close'])
  })

  it('gallery/swipe: the width of the narrow layout is the breakpoint of the geometry', () => {
    const { of, value } = contract.geometry['narrow.below-width'] ?? { value: 0 }
    expect([of, value]).toEqual(['breakpoint.tablet', 1])
    expect(tokens['breakpoint.tablet'].value.value).toBe(768)
  })

  it('gallery/role: a translation that is missing keeps the English text', () => {
    setup({ messages: { counter: undefined, photo: undefined, next: 'Suivante' } })
    expect([part('counter')?.textContent, button('Photo 2 of 6') !== null, button('Suivante') !== null]).toEqual(['1 / 6', true, true])
  })

  it('gallery/no-direct-feedback: with no provider, no haptic and no sound start', async () => {
    const feedback = watchFeedback()
    render(<Gallery title="Travel bag" photos={photos(3)} />)
    await userEvent.click(button('Next photo'))
    await openViewer()
    feedback.expectNone()
  })
})
