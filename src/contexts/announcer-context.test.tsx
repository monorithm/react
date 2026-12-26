// The tests of the announcer: the sequence of the messages, the repeats, the limit, the place of the live regions, and the page
// that is not in view. The browser test (test/browser/announcer.browser.test.tsx) uses the real dialogs.
import { act, render, screen } from '@testing-library/react'
import { Activity, type ReactNode, StrictMode, useEffect, useRef } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Announce, type AnnounceOptions, speechTime } from '../lib/announcer'
import { AnnouncerProvider, type LiveLine, useAnnounce, useLiveLines } from './announcer-context'

/** The texts that came into a live region, in their sequence. An assertive text has a mark. */
let heard: string[] = []
let watcher: MutationObserver
let announce: Announce

const App = ({ children }: { children?: ReactNode }) => {
  announce = useAnnounce()
  return children
}
const page = (children?: ReactNode) => (
  <AnnouncerProvider>
    <App>{children}</App>
  </AnnouncerProvider>
)
const regions = (root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>('[data-mono="announcer"]')]
/** What the regions show now. */
const now = () => regions().map((region) => region.textContent).join('')
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const say = (text: string, options?: AnnounceOptions) => act(() => announce(text, options))
/** All the messages, until the announcer is quiet. */
const all = async () => {
  await wait(60_000)
  return heard
}
const hide = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
}

beforeEach(() => {
  vi.useFakeTimers()
  heard = []
  watcher = new MutationObserver((changes) => {
    for (const { target } of changes) {
      const region = (target instanceof Element ? target : target.parentElement)?.closest('[aria-live]')
      if (region?.textContent) heard.push(`${region.getAttribute('aria-live') === 'assertive' ? '! ' : ''}${region.textContent}`)
    }
  })
  watcher.observe(document.body, { childList: true, characterData: true, subtree: true })
})
afterEach(() => {
  watcher.disconnect()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('announcer', () => {
  it('the two live regions are in the HTML of the server and empty, and a text comes into a region that is there', async () => {
    const html = renderToString(page('App'))
    expect(html).toContain('App')
    const root = document.createElement('div')
    root.innerHTML = html
    const states = regions(root).map((r) => [r.getAttribute('role'), r.getAttribute('aria-live'), r.getAttribute('aria-atomic'), r.textContent])
    expect(states).toEqual([['status', 'polite', 'true', ''], [null, 'assertive', 'true', '']])
    document.body.append(root)
    const server = regions()
    const error = vi.spyOn(console, 'error')
    const app = await act(async () => hydrateRoot(root, page('App')))
    say('Saved')
    expect(now()).toBe('')
    await wait(100)
    expect([now(), regions()[0] === server[0]]).toEqual(['Saved', true])
    expect(error).not.toHaveBeenCalled()
    await act(async () => app.unmount())
    root.remove()
  })

  it('a message waits until the time of the message before it ends, and the region is empty between the two', async () => {
    render(page())
    say('Saved')
    say('12 results')
    await wait(100)
    expect(now()).toBe('Saved')
    await wait(1499)
    expect(now()).toBe('Saved')
    await wait(1)
    expect(now()).toBe('')
    await wait(99)
    expect(now()).toBe('')
    await wait(1)
    expect(now()).toBe('12 results')
    await wait(1500)
    // A user who reads the page with the keys does not find an old message.
    expect(now()).toBe('')
    expect(await all()).toEqual(['Saved', '12 results'])
  })

  it('a longer text has more time, and a Chinese, Japanese, or Korean sign has the time of three letters', () => {
    expect([speechTime('Saved'), speechTime('a'.repeat(50)), speechTime('\u4fdd'.repeat(50)), speechTime('a'.repeat(500))]).toEqual([1500, 3500, 7000, 7000])
    expect(speechTime('\ud55c\uad6d\uc5b4 \u3072\u3089 \u6f22\u5b57'.repeat(3))).toBe(speechTime('a'.repeat(3 * 23)))
  })

  it('an assertive message stops a polite one, and it is before the polite messages that wait', async () => {
    render(page())
    say('Polite 1')
    await wait(300)
    say('Polite 2')
    say('Error 1', { level: 'assertive' })
    expect(now()).toBe('')
    await wait(100)
    expect(regions().map((r) => r.textContent)).toEqual(['', 'Error 1'])
    // It does not stop a different assertive message.
    say('Error 2', { level: 'assertive' })
    say('Error 3', { level: 'assertive' })
    await wait(500)
    expect(now()).toBe('Error 1')
    expect(await all()).toEqual(['Polite 1', '! Error 1', '! Error 2', '! Error 3', 'Polite 2'])
  })

  it('no repeats: the same message speaks one time, also with a different level; later it speaks again', async () => {
    render(page())
    say('Saved')
    say('Saved')
    await wait(200)
    say(' Saved ')
    say('Wait')
    say('Wait')
    expect(await all()).toEqual(['Saved', 'Wait'])
    say('Saved')
    expect(await all()).toEqual(['Saved', 'Wait', 'Saved'])
    heard = []
    say('One')
    await wait(200)
    say('Two')
    say('Not sent')
    say('Not sent', { level: 'assertive' })
    // A polite message does not take the level of the assertive one away.
    say('Not sent')
    expect(await all()).toEqual(['One', '! Not sent', 'Two'])
  })

  it('no repeats: the last message that the user hears is the last message of the app', async () => {
    render(page())
    say('Bold on')
    await wait(200)
    say('Bold off')
    say('Bold on')
    expect(await all()).toEqual(['Bold on', 'Bold off', 'Bold on'])
    heard = []
    // The first "on" goes away with the new "off", because "on" then comes directly after "on".
    say('Bold on')
    await wait(200)
    for (const text of ['Bold off', 'Bold on', 'Bold off']) say(text)
    expect(await all()).toEqual(['Bold on', 'Bold off'])
  })

  it('a message with an id takes the place of the message with the same id that waits', async () => {
    render(page())
    for (const count of [120, 40, 12]) say(`${count} results`, { id: 'results' })
    say('Saved')
    say('3 results', { id: 'results' })
    expect(await all()).toEqual(['Saved', '3 results'])
    heard = []
    say('Bold on', { id: 'bold' })
    await wait(200)
    say('Bold off', { id: 'bold' })
    say('Bold on', { id: 'bold' })
    expect(await all()).toEqual(['Bold on'])
    heard = []
    say('Saved')
    await wait(200)
    say('Not sent', { id: 'send', level: 'assertive' })
    say('Sent', { id: 'send' })
    expect(await all()).toEqual(['Saved', 'Sent'])
  })

  it('three messages wait at most: the oldest polite one goes away, and an assertive one never does', async () => {
    render(page())
    say('1')
    await wait(200)
    for (const text of ['2', '3', '4', '5']) say(text)
    expect(await all()).toEqual(['1', '3', '4', '5'])
    heard = []
    say('A', { level: 'assertive' })
    await wait(200)
    for (const text of ['B', 'C', 'D', 'E']) say(text, { level: 'assertive' })
    say('F')
    expect(await all()).toEqual(['! A', '! B', '! C', '! D', '! E'])
  })

  it('an empty text is not a message', async () => {
    render(page())
    say('')
    say('  \n')
    expect(await all()).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('a message at the first render of a component speaks one time, also in the strict mode', async () => {
    const Child = () => {
      const send = useAnnounce()
      useEffect(() => send('12 results'), [send])
      return null
    }
    render(<StrictMode>{page(<Child />)}</StrictMode>)
    expect(now()).toBe('')
    expect(await all()).toEqual(['12 results'])
  })

  it('while the page is not in view, the messages wait', async () => {
    render(page())
    say('One')
    await wait(200)
    hide(true)
    say('Two')
    await wait(60_000)
    expect([heard, now()]).toEqual([['One'], ''])
    hide(false)
    expect(await all()).toEqual(['One', 'Two'])
  })

  it('a provider in a hidden Activity keeps its messages until it shows', async () => {
    const tree = (mode: 'visible' | 'hidden') => <Activity mode={mode}>{page()}</Activity>
    const { rerender } = render(tree('visible'))
    say('One')
    await wait(200)
    rerender(tree('hidden'))
    say('Two')
    await wait(60_000)
    expect([heard, now()]).toEqual([['One'], ''])
    rerender(tree('visible'))
    expect(await all()).toEqual(['One', 'Two'])
  })

  it('while a modal dialog is open, the live regions are in it, and they are there before the text', async () => {
    const tree = (...dialogs: string[]) =>
      page(
        dialogs.map((name) => (
          <div key={name} role="dialog" aria-modal="true" aria-label={name}>
            <button type="button">Close</button>
          </div>
        )),
      )
    const { rerender } = render(tree('One', 'Two'))
    const inside = (name: string) => regions(screen.getByRole('dialog', { name })).map((r) => r.textContent)
    say('Saved')
    expect([inside('One'), inside('Two')]).toEqual([[], ['', '']])
    await wait(100)
    // The regions of the page stay empty: the message speaks one time.
    expect([inside('Two'), regions().length, regions().slice(2).map((r) => r.textContent)]).toEqual([['Saved', ''], 4, ['', '']])
    say('Not sent', { level: 'assertive' })
    await wait(100)
    expect(inside('Two')).toEqual(['', 'Not sent'])
    await wait(60_000)
    expect(regions().length).toBe(2)
    // The dialog goes away with a message in it.
    say('Copied')
    await wait(200)
    rerender(tree())
    say('Shared')
    expect(await all()).toEqual(['Saved', '! Not sent', 'Copied', 'Shared'])
    // A dialog that opens before the text comes gets the text.
    say('Later')
    rerender(tree('Three'))
    await wait(200)
    expect(inside('Three')).toEqual(['Later', ''])
  })

  it('while the dialog closes, the message waits; a surface that stays closed on the page does not stop it', async () => {
    const tree = (dialog: ReactNode) => page(dialog)
    const { rerender } = render(tree(<div role="dialog" aria-modal="true" data-closed="" />))
    say('Deleted')
    await wait(400)
    expect([now(), regions().length]).toEqual(['', 2])
    rerender(tree(null))
    await wait(200)
    expect(now()).toBe('Deleted')
    await wait(60_000)
    rerender(tree(<div role="dialog" aria-modal="true" data-state="closed" />))
    say('Moved')
    await wait(3000)
    expect(heard).toEqual(['Deleted', 'Moved'])
  })

  it('a provider inside a different provider uses the queue of the outer one', async () => {
    render(<AnnouncerProvider>{page()}</AnnouncerProvider>)
    expect(regions().length).toBe(2)
    say('Saved')
    expect(await all()).toEqual(['Saved'])
  })

  it('with no provider, a message does nothing, and the console tells the cause one time', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(<App />)
    const first = announce
    say('Saved')
    rerender(<App />)
    say('Saved')
    expect([announce === first, error.mock.calls.length]).toEqual([true, 1])
    expect(error.mock.calls[0]?.[0]).toContain('AnnouncerProvider')
  })

  it('the function stays the same, a message does not render the app again, and the end of the app stops the timers', async () => {
    const renders = vi.fn()
    const Child = () => {
      renders()
      useAnnounce()
      return null
    }
    const { rerender, unmount } = render(page(<Child />))
    const first = announce
    rerender(page(<Child />))
    expect(announce).toBe(first)
    const before = renders.mock.calls.length
    say('Saved')
    say('Shared')
    await wait(200)
    expect([now(), renders.mock.calls.length]).toEqual(['Saved', before])
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

/** A component with a live region of its own. */
function Lines({ lines }: { lines: LiveLine[] }) {
  const region = useRef<HTMLParagraphElement>(null)
  const { told, regions: own } = useLiveLines(region, lines)
  return (
    <>
      <p ref={region} aria-live="polite" data-testid="lines">
        {lines.map(({ key, text }) => (told.has(key) ? null : <span key={key}>{text}</span>))}
      </p>
      {own}
    </>
  )
}

describe('useLiveLines', () => {
  const dialog = (children?: ReactNode) => (
    <div role="dialog" aria-modal="true">
      {children}
    </div>
  )
  const list = (...texts: string[]): LiveLine[] => texts.map((text, key) => ({ key, text }))
  const own = () => screen.getByTestId('lines').textContent
  const inside = () => regions(screen.getByRole('dialog')).map((r) => r.textContent)

  it('while a modal surface is open, a new line is in the surface and not in the region of the component', async () => {
    const tree = (lines: LiveLine[], surface?: ReactNode) => (
      <StrictMode>
        {page(
          <>
            <Lines lines={lines} />
            {surface}
          </>,
        )}
      </StrictMode>
    )
    const { rerender } = render(tree(list()))
    rerender(tree(list('One')))
    expect(own()).toBe('One')
    await wait(16)
    rerender(tree(list('One'), dialog()))
    rerender(tree(list('One', 'Two'), dialog()))
    expect(own()).toBe('One')
    await wait(200)
    expect([own(), inside()]).toEqual(['One', ['Two', '']])
    // The surface closes: the line does not come back, and the next line is in the region again.
    await wait(60_000)
    rerender(tree(list('One', 'Two')))
    await wait(200)
    expect(own()).toBe('One')
    rerender(tree(list('One', 'Two', 'Three')))
    await wait(200)
    expect([own(), now()]).toEqual(['OneThree', ''])
  })

  it('a surface of the same event comes into the page after the line: before the next paint, the line goes to it', async () => {
    const tree = (lines: LiveLine[], surface?: ReactNode) =>
      page(
        <>
          <Lines lines={lines} />
          {surface}
        </>,
      )
    const { rerender } = render(tree(list()))
    rerender(tree([{ key: 'a', text: 'Not sent', level: 'assertive' }]))
    rerender(tree([{ key: 'a', text: 'Not sent', level: 'assertive' }], dialog()))
    expect(own()).toBe('Not sent')
    await wait(16)
    expect(own()).toBe('')
    await wait(200)
    expect(inside()).toEqual(['', 'Not sent'])
    // A surface that opens after the paint does not take the line.
    rerender(tree([{ key: 'b', text: 'Saved' }]))
    await wait(16)
    rerender(tree([{ key: 'b', text: 'Saved' }], dialog()))
    await wait(60_000)
    expect(own()).toBe('Saved')
  })

  it('a new text of the same line is a new message, and it takes the place of a text that waits', async () => {
    const tree = (text: string, surface?: ReactNode) =>
      page(
        <>
          <Lines lines={[{ key: 'task', text }]} />
          {surface}
        </>,
      )
    const { rerender } = render(tree('Uploading', dialog()))
    rerender(tree('Uploaded', dialog()))
    expect(await all()).toEqual(['Uploaded'])
    // The surface closed: the region of the component tells the next texts, also a text that the announcer told before.
    rerender(tree('Upload again'))
    expect(own()).toBe('Upload again')
    rerender(tree('Uploaded'))
    expect(own()).toBe('Uploaded')
  })

  it('a component in the surface tells its lines, and while the surface closes, the announcer tells them on the page', async () => {
    const tree = (lines: LiveLine[], closed?: '') =>
      page(
        <div role="dialog" aria-modal="true" data-closed={closed}>
          <Lines lines={lines} />
        </div>,
      )
    const { rerender } = render(tree(list()))
    rerender(tree(list('One')))
    await wait(200)
    expect([own(), regions().length]).toEqual(['One', 2])
    rerender(tree(list('One', 'Two'), ''))
    expect(own()).toBe('One')
    rerender(page())
    await wait(300)
    expect(now()).toBe('Two')
  })

  it('with no provider, the component has its own announcer', async () => {
    const tree = (lines: LiveLine[]) => (
      <>
        <Lines lines={lines} />
        {dialog()}
      </>
    )
    const { rerender } = render(tree(list()))
    rerender(tree(list('One')))
    await wait(200)
    expect([own(), inside()]).toEqual(['', ['One', '']])
  })
})
