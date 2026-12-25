// The tests of the Document viewer. Each name starts with the id of a clause of ir/contracts/document-viewer.json. The
// scroll, the pinch, and the layout are in the browser test, because this test document has no layout.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { tokens } from '@monorithm/react/tokens/values'
import { DocumentRow } from '../document-row/document-row'
import { type DocumentViewerPage, DocumentViewer, type DocumentViewerProps } from '.'
import { pageAt } from './document-viewer.position'

const contract = loadContract('document-viewer')
const NAME = 'yearly-statement-2026.pdf'
const images: DocumentViewerPage[] = [1, 2, 3].map((n) => ({ src: `https://media.test/${n}.png`, width: 800, height: 1131 }))
const mixed: DocumentViewerPage[] = [{ src: 'https://media.test/1.png', alt: 'Cover' }, { render: <p>Total: 1,240.00</p>, label: 'Amounts' }, { render: <input aria-label="Note" /> }]

const part = (name: string) => document.querySelector(`[data-part="${name}"]`) as HTMLElement
const parts = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)]
const button = (name: string) => screen.getByRole('button', { name })
const dialog = () => screen.queryByRole('dialog', { name: NAME })
const zoom = () => [part('percent').textContent, part('pages').style.getPropertyValue('--viewer-zoom')]

/** The calls that scroll a page to the start of the area: the page and the motion. */
const scrolled: [number, unknown][] = []
beforeEach(() => {
  scrolled.length = 0
  Element.prototype.scrollIntoView = function (this: Element, options) {
    scrolled.push([parts('page').indexOf(this as HTMLElement) + 1, (options as ScrollIntoViewOptions).behavior])
  }
})
afterEach(() => {
  delete (Element.prototype as Partial<Element>).scrollIntoView
  vi.unstubAllGlobals()
})

/** A window less than 768 px wide: the full screen. */
const narrowWindow = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(width < 768px)', addEventListener: () => {}, removeEventListener: () => {} }))

function setup(props: Partial<DocumentViewerProps> = {}) {
  const moments: MomentEvent[] = []
  const changes: boolean[] = []
  const tree = (more: Partial<DocumentViewerProps> = {}) => (
    <MomentProvider onMoment={(m) => moments.push(m)}>
      <DocumentViewer name={NAME} pages={images} locale="en" trigger={<button type="button">View</button>} onOpenChange={(open) => changes.push(open)} {...props} {...more} />
    </MomentProvider>
  )
  const view = render(tree())
  return { changes, change: (more: Partial<DocumentViewerProps>) => view.rerender(tree(more)), sent: () => moments.filter((m) => m.source === 'document-viewer').map((m) => m.moment) }
}
async function open(props?: Partial<DocumentViewerProps>) {
  const result = setup(props)
  await userEvent.click(button('View'))
  await waitFor(() => expect(document.activeElement).toBe(part('pages')))
  return result
}

describe('DocumentViewer', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'pages', 'counter', 'zoom', 'zoom-actions', 'keys', 'save', 'form', 'close', 'loading', 'failed', 'target', 'direction', 'motion', 'moment',
        'no-direct-feedback', 'forced-colors',
      ].map((c) => `document-viewer/${c}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('document-viewer/role: a translation that is missing keeps the English text', async () => {
    await open({ onDownload: () => {}, messages: { counter: undefined, download: undefined, close: 'Fermer' } })
    expect([part('counter').textContent, button('Download') !== null, button('Fermer') !== null]).toEqual(['1 / 3', true, true])
  })

  it('document-viewer/role: a modal dialog with the complete file name as its title', async () => {
    await open()
    expect(dialog()?.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('heading', { name: NAME })).toBeTruthy()
    // The layout cuts the first visible part. The last characters and the extension are parts of their own.
    expect([...part('name').querySelectorAll('[aria-hidden]')].map((el) => el.textContent)).toEqual(['yearly-statement-', '2026', '.pdf'])
  })

  it('document-viewer/role: axe finds no violation in each state', async () => {
    const { change } = await open({ pages: mixed.slice(0, 2), onDownload: () => {}, onShare: () => {}, onRetry: () => {} })
    expect(await violations(dialog() as HTMLElement)).toEqual([])
    act(() => part('page').querySelector('img')?.dispatchEvent(new Event('error')))
    expect(await violations(dialog() as HTMLElement)).toEqual([])
    change({ pages: undefined })
    expect(await violations(dialog() as HTMLElement)).toEqual([])
    change({ failed: true })
    expect(await violations(dialog() as HTMLElement)).toEqual([])
  })

  it('document-viewer/pages: images and rendered elements in one list, each with its position', async () => {
    await open({ pages: mixed })
    const list = within(screen.getByRole('group', { name: 'Pages' })).getByRole('list')
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(within(list).getByRole('img').getAttribute('alt')).toBe('Page 1 of 3, Cover')
    expect(within(within(list).getByRole('group', { name: 'Page 2 of 3, Amounts' })).getByText('Total: 1,240.00')).toBeTruthy()
    expect(within(list).getByRole('group', { name: 'Page 3 of 3' })).toBeTruthy()
  })

  it('document-viewer/pages: the first image loads immediately, and the others when they are near', async () => {
    await open()
    expect([...document.querySelectorAll('[data-part="page"] img')].map((i) => i.getAttribute('loading'))).toEqual(['eager', 'lazy', 'lazy'])
  })

  it('document-viewer/counter: the position and the number, in the digits of the locale', async () => {
    const { change } = await open()
    expect([part('counter').textContent, part('header').contains(part('counter'))]).toEqual(['1 / 3', true])
    change({ locale: 'ar-EG' })
    expect(part('counter').textContent).toBe('\u0661 / \u0663')
    change({ messages: { counter: (position, count) => `${position} of ${count}` } })
    expect(part('counter').textContent).toBe('1 of 3')
  })

  it('document-viewer/counter: the page at the middle, the first page at the start, and the last page at the end', async () => {
    await open()
    const area = part('pages')
    // An area of 600 px. Three pages of 400 px with a gap of 100 px, thus the scroll has 800 px.
    Object.defineProperties(area, { clientHeight: { value: 600 }, scrollHeight: { value: 1400 } })
    area.getBoundingClientRect = () => new DOMRect(0, 0, 500, 600)
    parts('page').forEach((page, i) => {
      page.getBoundingClientRect = () => new DOMRect(0, i * 500 - area.scrollTop, 500, 400)
    })
    const at = (top: number) => {
      area.scrollTop = top
      return pageAt(area)
    }
    expect([at(0), at(199), at(200), at(699), at(700), at(800)]).toEqual([0, 0, 1, 1, 2, 2])
    area.scrollTop = 250
    act(() => area.dispatchEvent(new Event('scroll')))
    expect(part('counter').textContent).toBe('2 / 3')
  })

  it('document-viewer/zoom: the actions and the keys go from 100 % to 400 %', async () => {
    await open()
    await userEvent.click(button('Zoom in'))
    expect(zoom()).toEqual(['150%', '1.5'])
    await userEvent.keyboard('+=')
    expect(zoom()).toEqual(['338%', '3.375'])
    await userEvent.keyboard('+')
    expect(zoom()).toEqual(['400%', '4'])
    await userEvent.keyboard('-')
    expect(zoom()).toEqual(['267%', String(4 / 1.5)])
    await userEvent.keyboard('0')
    expect(zoom()).toEqual(['100%', '1'])
    // With the Control key, the key is for the browser.
    await userEvent.keyboard('{Control>}+{/Control}')
    expect(zoom()).toEqual(['100%', '1'])
  })

  it('document-viewer/zoom: a field of a rendered page keeps its keys', async () => {
    await open({ pages: mixed })
    await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), '10-0+')
    expect([(screen.getByRole('textbox') as HTMLInputElement).value, part('percent').textContent]).toEqual(['10-0+', '100%'])
  })

  it('document-viewer/zoom-actions: one action is disabled at a limit, and assistive technology tells the new zoom', async () => {
    await open()
    const disabled = () => ['Zoom out', 'Zoom in'].map((name) => button(name).getAttribute('aria-disabled') === 'true')
    expect(disabled()).toEqual([true, false])
    await userEvent.click(button('Zoom in'))
    expect([disabled(), part('spoken').textContent]).toEqual([[false, false], '150%'])
    await userEvent.keyboard('{+}{+}{+}')
    expect([disabled(), part('spoken').textContent]).toEqual([[false, true], '400%'])
    // The action keeps the focus at its limit.
    expect(document.activeElement).toBe(button('Zoom in'))
  })

  it('document-viewer/keys: the area has the focus, and Page Down and Page Up go from page to page', async () => {
    await open()
    await userEvent.keyboard('{PageDown}')
    expect([scrolled, part('spoken').textContent]).toEqual([[[2, 'smooth']], 'Page 2 of 3'])
    // A second press counts from the page where the first one goes.
    await userEvent.keyboard('{PageDown}')
    expect([scrolled.at(-1), part('spoken').textContent]).toEqual([[3, 'smooth'], 'Page 3 of 3'])
    // There is no page 4: the browser scrolls the rest of the last page.
    const key = new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true })
    act(() => void part('pages').dispatchEvent(key))
    expect([scrolled.length, key.defaultPrevented]).toEqual([2, false])
    await userEvent.keyboard('{PageUp}')
    expect(scrolled.at(-1)).toEqual([2, 'smooth'])
  })

  it('document-viewer/keys: after a different scroll, assistive technology tells the same position again', async () => {
    await open()
    const area = part('pages')
    for (const away of [() => userEvent.keyboard('{Home}'), () => fireEvent.wheel(area), () => fireEvent.pointerDown(area), () => act(() => new Promise<void>((resolve) => (area.dispatchEvent(new Event('scrollend')), setTimeout(resolve, 130))))]) {
      await userEvent.keyboard('{PageDown}')
      expect(part('spoken').textContent).toBe('Page 2 of 3')
      // The area is not at page 2: this document has no layout, thus each page is at the same place.
      area.getBoundingClientRect = () => new DOMRect(0, 500, 500, 600)
      await away()
      expect(part('spoken').textContent).toBe('')
    }
  })

  it('document-viewer/keys: a component in a rendered page is not a page', async () => {
    await open({ pages: [{ render: <DocumentRow name="note.pdf" /> }, { render: 'End' }] })
    await userEvent.keyboard('{PageDown}')
    // The row has a part with the same name between the two pages.
    expect([scrolled.at(-1)?.[0], part('spoken').textContent]).toEqual([3, 'Page 2 of 2'])
  })

  it('document-viewer/save: a press on Download and on Share only calls the app', async () => {
    const calls: string[] = []
    const actions = { onDownload: () => calls.push('download'), onShare: () => calls.push('share') }
    const { change } = await open(actions)
    expect(part('share')).toBeNull()
    await userEvent.click(button('Download'))
    // The full screen has Share, and not Download.
    narrowWindow()
    change({})
    expect(part('download')).toBeNull()
    await userEvent.click(button('Share'))
    expect([calls, dialog() !== null]).toEqual([['download', 'share'], true])
  })

  it('document-viewer/save: one action of the app shows in each form', async () => {
    const { change } = await open({ onDownload: undefined, onShare: () => {} })
    expect([part('download') !== null, part('share') !== null]).toEqual([false, true])
    narrowWindow()
    change({ onDownload: () => {}, onShare: undefined })
    expect([part('download') !== null, part('share') !== null]).toEqual([true, false])
  })

  it('document-viewer/form: the sequence of the header, for the dialog and for the full screen', async () => {
    const { change } = await open({ onDownload: () => {}, onShare: () => {} })
    const sequence = () => within(part('header')).getAllByRole('button').map((el) => el.getAttribute('aria-label'))
    expect(sequence()).toEqual(['Zoom out', 'Zoom in', 'Download', 'Close'])
    narrowWindow()
    change({})
    expect([sequence(), part('header').contains(part('counter')), part('counter').textContent]).toEqual([['Close', 'Zoom out', 'Zoom in', 'Share'], false, '1 / 3'])
  })

  it('document-viewer/form: the width of the full screen is the breakpoint of the geometry', () => {
    const { of, value } = contract.geometry['narrow.below-width'] ?? { value: 0 }
    expect([of, value]).toEqual(['breakpoint.tablet', 1])
    expect(tokens['breakpoint.tablet'].value.value).toBe(768)
  })

  it('document-viewer/close: Escape, the action, and a press on the scrim close it, and the focus goes back', async () => {
    const { changes } = setup()
    for (const close of [() => userEvent.keyboard('{Escape}'), () => userEvent.click(button('Close')), () => userEvent.click(part('scrim'))]) {
      await userEvent.click(button('View'))
      await waitFor(() => expect(document.activeElement).toBe(part('pages')))
      await close()
      await waitFor(() => expect(dialog()).toBeNull())
      await waitFor(() => expect(document.activeElement).toBe(button('View')))
    }
    expect(changes).toEqual([true, false, true, false, true, false])
  })

  it('document-viewer/close: the app can keep the viewer open, and each close calls it again', async () => {
    const { changes, sent } = setup({ trigger: undefined, open: true })
    expect(await screen.findByRole('dialog', { name: NAME })).toBeTruthy()
    for (const close of [() => userEvent.click(button('Close')), () => userEvent.click(button('Close')), () => userEvent.keyboard('{Escape}'), () => userEvent.click(part('scrim'))]) await close()
    expect([changes, sent()]).toEqual([[false, false, false, false], ['open', 'close']])
  })

  it('document-viewer/close: each Back closes it one time, and the app can hold the state', async () => {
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
    const { change, changes, sent } = setup({ trigger: undefined, open: true })
    expect(await screen.findByRole('dialog', { name: NAME })).toBeTruthy()
    act(() => {
      watchers[0]?.onclose?.()
      watchers[0]?.onclose?.()
    })
    expect([changes, sent(), dialog() !== null]).toEqual([[false], ['open', 'close'], true])
    // The browser closes a watcher one time, thus the next Back has a new one.
    await waitFor(() => expect(watchers).toHaveLength(2))
    act(() => watchers[1]?.onclose?.())
    expect(changes).toEqual([false, false])
    change({ open: false })
    await waitFor(() => expect(dialog()).toBeNull())
    expect([watchers.length, watchers[1]?.destroy]).toEqual([2, expect.toSatisfy((destroy) => destroy.mock.calls.length === 1)])
  })

  it('document-viewer/loading: a spinner with a name, and the actions stay in the header', async () => {
    await open({ pages: undefined, onDownload: () => {} })
    expect([part('counter'), part('page')]).toEqual([null, null])
    await waitFor(() => expect(part('message').textContent).toBe('Loading'))
    expect(['Zoom out', 'Zoom in'].map((name) => button(name).getAttribute('aria-disabled'))).toEqual(['true', 'true'])
    expect([button('Download'), button('Close')].map((el) => el.getAttribute('aria-disabled') === 'true')).toEqual([false, false])
    await userEvent.keyboard('+{PageDown}')
    expect([part('percent').textContent, scrolled]).toEqual(['100%', []])
  })

  it('document-viewer/loading: a page has its place and a spinner until its image comes', async () => {
    await open()
    const page = part('page')
    expect([page.dataset.phase, page.style.getPropertyValue('--page-ratio'), page.querySelector('[data-mono="progress"]') !== null]).toEqual(['loading', '800 / 1131', true])
    act(() => page.querySelector('img')?.dispatchEvent(new Event('load')))
    expect([part('page').dataset.phase, part('page').querySelector('[data-mono="progress"]')]).toEqual(['loaded', null])
  })

  it('document-viewer/failed: the document has a text and Try again, and the focus stays in the viewer', async () => {
    const onRetry = vi.fn()
    const { change } = await open({ failed: true, onRetry, onDownload: () => {} })
    expect([part('message').textContent, part('spoken').textContent]).toEqual(['Cannot show the documentTry again', 'Cannot show the document'])
    expect(button('Download')).toBeTruthy()
    await userEvent.click(button('Try again'))
    expect([onRetry.mock.calls.length, document.activeElement]).toEqual([1, part('pages')])
    change({ failed: false })
    expect(parts('page')).toHaveLength(3)
    // Without a function of the app, there is no action.
    change({ failed: true, onRetry: undefined })
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('document-viewer/failed: one page has its own message, and the other pages stay', async () => {
    await open()
    act(() => parts('page')[1]?.querySelector('img')?.dispatchEvent(new Event('error')))
    const failed = screen.getByRole('group', { name: 'Page 2 of 3' })
    expect([within(failed).getByText('Cannot show the page').tagName, screen.getAllByRole('img').length, part('counter').textContent]).toEqual(['SPAN', 2, '1 / 3'])
    await userEvent.click(button('Try again'))
    expect([parts('page')[1]?.dataset.phase, screen.getAllByRole('img').length, document.activeElement]).toEqual(['loading', 3, part('pages')])
  })

  it('document-viewer/target: each action of the header has the medium size of the density', async () => {
    await open({ onDownload: () => {}, onShare: () => {} })
    expect(within(part('header')).getAllByRole('button').map((el) => el.dataset.size)).toEqual(['md', 'md', 'md', 'md'])
    const { values } = tokens['size.control-md']
    expect([values['density=pointer'].value, values['density=touch'].value]).toEqual([32, 44])
  })

  it('document-viewer/direction: the viewer gets the direction and the other axes of its control', async () => {
    render(
      <div dir="rtl" data-theme="light" data-density="touch" data-motion="reduced">
        <DocumentViewer name={NAME} pages={mixed} trigger={<button type="button">View</button>} />
      </div>,
    )
    await userEvent.click(button('View'))
    const root = (await screen.findByRole('dialog', { name: NAME })).closest('[data-theme]')
    expect(['dir', 'data-theme', 'data-density', 'data-motion'].map((name) => root?.getAttribute(name))).toEqual(['rtl', 'light', 'touch', 'reduced'])
    // The name of a file and the text of a page keep their own direction.
    expect([part('name'), screen.getByText('Total: 1,240.00').parentElement].map((el) => el?.getAttribute('dir'))).toEqual(['auto', 'auto'])
  })

  it('document-viewer/motion: with reduced motion, a new page shows immediately', async () => {
    render(
      <div data-motion="reduced">
        <DocumentViewer name={NAME} pages={images} trigger={<button type="button">View</button>} />
      </div>,
    )
    await userEvent.click(button('View'))
    await waitFor(() => expect(document.activeElement).toBe(part('pages')))
    await userEvent.keyboard('{PageDown}')
    expect(scrolled).toEqual([[2, 'instant']])
  })

  it('document-viewer/moment: open and close, and the actions emit press', async () => {
    const moments: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(m) => moments.push(m)}>
        <DocumentViewer name={NAME} pages={images} trigger={<button type="button">View</button>} />
      </MomentProvider>,
    )
    await userEvent.click(button('View'))
    await waitFor(() => expect(document.activeElement).toBe(part('pages')))
    await userEvent.click(button('Zoom in'))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(dialog()).toBeNull())
    expect(moments.map((m) => [m.source, m.moment])).toEqual([
      ['document-viewer', 'open'],
      ['icon-button', 'press'],
      ['document-viewer', 'close'],
    ])
  })

  it('document-viewer/no-direct-feedback: with no provider, no haptic and no sound start', async () => {
    const feedback = watchFeedback()
    render(<DocumentViewer name={NAME} pages={images} defaultOpen />)
    await userEvent.click(await screen.findByRole('button', { name: 'Zoom in' }))
    await userEvent.click(button('Close'))
    await waitFor(() => expect(dialog()).toBeNull())
    feedback.expectNone()
  })
})
