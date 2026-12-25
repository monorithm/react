// The tests of the Feed video. Each name starts with the id of a clause of ir/contracts/feed-video.json. jsdom has no
// media and no layout: the tests give a simple element that plays, and they tell the component what is in view. The
// browser test plays real videos in a real feed.
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { tokens } from '@monorithm/react/tokens/values'
import { FeedAction, FeedVideo, type FeedVideoProps, VideoFeed } from '.'
import { setSound } from './feed-video.sound'
import { actionCount, actions, actionsInFeed, actionsNext, actionsOnPicture, film, informationShade, picture, pictureAlone, pictureInFeed, postInFeed, postRatios, progress, top } from './feed-video.variants'
import { MIN_PART } from './feed-video.view'

const contract = loadContract('feed-video')

let playing: WeakSet<HTMLMediaElement>
/** The videos that the browser permits only without sound. */
let strict: boolean
let play: ReturnType<typeof vi.spyOn>
let moments: MomentEvent[]
let reduced: boolean

/** The observer of the page. A test tells it which part of an element is in view. */
class Observer {
  static last: Observer | undefined
  elements = new Set<Element>()
  constructor(readonly notify: IntersectionObserverCallback) {
    Observer.last = this
  }
  observe = (el: Element) => void this.elements.add(el)
  unobserve = (el: Element) => void this.elements.delete(el)
  disconnect = () => this.elements.clear()
}

beforeEach(() => {
  playing = new WeakSet()
  strict = false
  moments = []
  reduced = false
  Observer.last = undefined
  setSound(false)
  vi.stubGlobal('IntersectionObserver', Observer)
  vi.stubGlobal('matchMedia', (media: string) => ({ media, matches: reduced && media.includes('reduced-motion'), addEventListener: () => {}, removeEventListener: () => {} }))
  vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(function (this: HTMLMediaElement) {
    return !playing.has(this)
  })
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    if (strict && !this.muted) return Promise.reject(new DOMException('No press', 'NotAllowedError'))
    playing.add(this)
    fireEvent.play(this)
    fireEvent.playing(this)
    return Promise.resolve()
  })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    if (!playing.has(this)) return
    playing.delete(this)
    fireEvent.pause(this)
  })
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(document, 'visibilityState')
  Reflect.deleteProperty(navigator, 'connection')
})

const Post = (props: Partial<FeedVideoProps>) => <FeedVideo src="film.webm" title="New bags, by Alex Kim" duration={45} locale="en" {...props} />
const show = (ui: ReactElement) => render(<MomentProvider onMoment={(m) => moments.push(m)}>{ui}</MomentProvider>)
const post = (name = 'New bags, by Alex Kim') => screen.getByRole('article', { name })
const videoOf = (name?: string) => post(name).querySelector('video') as HTMLVideoElement
const surface = (name?: string) => post(name).querySelector('[data-part="surface"]') as HTMLButtonElement
const part = (name: string, of?: string) => post(of).querySelector(`[data-part="${name}"]`) as HTMLElement
const state = (name?: string) => post(name).getAttribute('data-state')
/** Tells the page which part of each picture is in view, from 0 to 1. */
const view = async (parts: Record<string, number>) =>
  act(async () => {
    const entries = Object.entries(parts).map(([name, ratio]) => ({ target: part('picture', name), intersectionRatio: ratio, intersectionRect: { height: 0 }, rootBounds: { height: 800 } }))
    Observer.last?.notify(entries as unknown as IntersectionObserverEntry[], Observer.last as unknown as IntersectionObserver)
  })
const NAME = 'New bags, by Alex Kim'
const press = (el: Element) => act(async () => void fireEvent.click(el))

describe('FeedVideo', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      ['role', 'start', 'stop', 'no-sound', 'quiet', 'press', 'sound', 'progress', 'scrim', 'layout', 'waiting', 'failed', 'feed', 'target', 'motion', 'moment', 'forced-colors'].map((c) => `feed-video/${c}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('feed-video/role: the feed, its posts with their position, and a name for each control', async () => {
    show(
      <VideoFeed label="For you">
        <Post title="One" actions={<FeedAction label="Save, 1,204 saves" icon={<svg />} count="1.2K" pressed />} />
        <Post title="Two" />
      </VideoFeed>,
    )
    const feed = screen.getByRole('feed', { name: 'For you' })
    expect(within(feed).getAllByRole('article').map((el) => [el.getAttribute('aria-label'), el.getAttribute('aria-posinset'), el.getAttribute('aria-setsize')])).toEqual([
      ['One', '1', '2'],
      ['Two', '2', '2'],
    ])
    expect(within(post('One')).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Play video', 'Turn on sound', 'Save, 1,204 saves'])
    expect(within(screen.getByRole('group', { name: 'Actions' })).getByRole('button').getAttribute('aria-pressed')).toBe('true')
    // Each button is a stop of the Tab key, also in Safari. The video has no name, thus it is not a stop.
    expect(within(post('One')).getAllByRole('button').map((b) => b.getAttribute('tabindex'))).toEqual(['0', '0', '0'])
    expect(post('One').querySelector('video')?.getAttribute('tabindex')).toBe('-1')
    // The short number is for the eyes only: the name has the complete number.
    expect(screen.getByText('1.2K').getAttribute('aria-hidden')).toBe('true')
    await view({ One: 1 })
    expect(surface('One').getAttribute('aria-label')).toBe('Pause video')
  })

  it('feed-video/role: axe finds no violation in a feed, with a post that failed', async () => {
    const { container } = show(
      <VideoFeed label="For you">
        <Post title="One" heading="For you" actions={<FeedAction label="Share" icon={<svg />} />} dataSaver>
          <p>New bags are available.</p>
        </Post>
        <Post title="Two" />
      </VideoFeed>,
    )
    fireEvent.error(videoOf('Two'))
    expect(await violations(container)).toEqual([])
  })

  it('feed-video/start: 60% in view starts the video, without sound', async () => {
    const started = vi.fn()
    show(<Post onPlay={started} />)
    await view({ [NAME]: 0.5 })
    expect([MIN_PART, state(), play.mock.calls.length]).toEqual([0.6, 'idle', 0])
    await view({ [NAME]: 0.6 })
    expect([state(), videoOf().muted, videoOf().loop, videoOf().hasAttribute('playsinline'), started.mock.calls.length]).toEqual(['playing', true, true, true, 1])
  })

  it('feed-video/start: one video at a time, the one with the largest part in view', async () => {
    show(
      <>
        <Post title="One" />
        <Post title="Two" />
      </>,
    )
    await view({ One: 0.7, Two: 0.9 })
    expect([state('One'), state('Two')]).toEqual(['idle', 'playing'])
    // With two equal parts, the video that plays stays.
    await view({ One: 0.9 })
    expect([state('One'), state('Two')]).toEqual(['idle', 'playing'])
    await view({ One: 1 })
    expect([state('One'), state('Two')]).toEqual(['playing', 'idle'])
    // A press selects a video that is in view.
    await press(surface('Two'))
    expect([state('One'), state('Two')]).toEqual(['idle', 'playing'])
    await view({ Two: 0.4 })
    expect([state('One'), state('Two')]).toEqual(['playing', 'idle'])
  })

  it('feed-video/start: the video of a feed over the page plays, and the video below the feed does not start between two posts', async () => {
    const changed = vi.fn()
    const Page = ({ open }: { open: boolean }) => (
      <>
        <Post title="Page" />
        {open ? (
          <VideoFeed label="For you" onIndexChange={changed}>
            {['One', 'Two', 'Three'].map((name) => (
              <Post key={name} title={name} poster="poster.jpg" />
            ))}
          </VideoFeed>
        ) : null}
      </>
    )
    const { rerender } = render(<Page open={false} />)
    await view({ Page: 1 })
    // The user pressed the video before the app opens the feed.
    await press(surface('Page'))
    await press(surface('Page'))
    expect(state('Page')).toBe('playing')
    await act(async () => rerender(<Page open />))
    await view({ One: 1 })
    const states = () => ['Page', 'One', 'Two', 'Three'].map((name) => state(name))
    expect(states()).toEqual(['idle', 'playing', 'idle', 'idle'])
    await view({ One: 0.4, Two: 0.5 })
    expect(states()).toEqual(['idle', 'idle', 'idle', 'idle'])
    await view({ One: 0, Two: 1 })
    expect([states(), changed.mock.calls, videoOf('Three').hasAttribute('poster')]).toEqual([['idle', 'idle', 'playing', 'idle'], [[1]], true])
    // The feed is not in view, for example in a dialog that is hidden and stays in the page.
    await view({ Two: 0 })
    expect(state('Page')).toBe('playing')
    await view({ Two: 1 })
    expect(states()).toEqual(['idle', 'idle', 'playing', 'idle'])
    // The feed closes, and no part of the page changes its position.
    rerender(<Page open={false} />)
    await act(async () => {})
    expect(state('Page')).toBe('playing')
  })

  it('feed-video/start: a change of the page below an open feed does not stop the feed', async () => {
    show(
      <>
        <Post title="Page" />
        <Post title="Next" />
        <VideoFeed label="For you">
          <Post title="One" />
        </VideoFeed>
      </>,
    )
    const states = () => ['Page', 'Next', 'One'].map((name) => state(name))
    await view({ Page: 1 })
    await view({ One: 1 })
    expect(states()).toEqual(['idle', 'idle', 'playing'])
    // For example a turn of the phone, or an image that loads late.
    await view({ Page: 0, Next: 1 })
    expect(states()).toEqual(['idle', 'idle', 'playing'])
  })

  it('feed-video/start: a feed next to a different video knows its post in view, and a press or a new post plays', async () => {
    const changed = vi.fn()
    show(
      <>
        <Post title="Page" />
        <VideoFeed label="For you" onIndexChange={changed}>
          {['One', 'Two', 'Three'].map((name) => (
            <Post key={name} title={name} poster="poster.jpg" />
          ))}
        </VideoFeed>
      </>,
    )
    const states = () => ['Page', 'One', 'Two'].map((name) => state(name))
    // The two come into view at the same time: the feed plays.
    await view({ Page: 1, One: 1 })
    expect(states()).toEqual(['idle', 'playing', 'idle'])
    await press(surface('Page'))
    expect(states()).toEqual(['playing', 'idle', 'idle'])
    // A dialog that hides the page does not change the post in view.
    expect(changed).not.toHaveBeenCalled()
    await view({ One: 0, Two: 1 })
    expect([states(), changed.mock.calls, videoOf('Three').hasAttribute('poster')]).toEqual([['idle', 'idle', 'playing'], [[1]], true])
  })

  it('feed-video/stop: out of view or with a page that is not visible, and it continues from the same time', async () => {
    const stopped = vi.fn()
    show(<Post onPause={stopped} />)
    await view({ [NAME]: 1 })
    videoOf().currentTime = 7
    await view({ [NAME]: 0.3 })
    expect([state(), videoOf().paused, stopped.mock.calls.length]).toEqual(['idle', true, 1])
    // The browser sends the event pause later. A post that is out of view has no play icon.
    fireEvent.pause(videoOf())
    expect([state(), part('play-icon')]).toEqual(['idle', null])
    await view({ [NAME]: 1 })
    expect([state(), videoOf().currentTime]).toEqual(['playing', 7])

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    expect(videoOf().paused).toBe(true)
    Reflect.deleteProperty(document, 'visibilityState')
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    expect(videoOf().paused).toBe(false)

    // The user paused the video, then it goes out of view and comes back.
    await press(surface())
    expect(state()).toBe('paused')
    await view({ [NAME]: 0 })
    await view({ [NAME]: 1 })
    expect(state()).toBe('playing')
  })

  it('feed-video/no-sound: the element has no sound before the first press on the control of the sound', async () => {
    show(<Post />)
    expect(videoOf().muted).toBe(true)
    await view({ [NAME]: 1 })
    await press(surface())
    await press(surface())
    expect(videoOf().muted).toBe(true)
  })

  it('feed-video/quiet: with the data saver, the poster, the play icon, the length, and the label', async () => {
    show(<Post dataSaver poster="poster.jpg" />)
    await view({ [NAME]: 1 })
    expect([state(), play.mock.calls.length, videoOf().getAttribute('preload'), videoOf().getAttribute('poster')]).toEqual(['poster', 0, 'none', 'poster.jpg'])
    expect([part('length').textContent, part('saver').textContent, part('play-icon') !== null, part('sound')]).toEqual(['0:45', 'Data saver', true, null])
    // Assistive technology hears the length after the name of the control.
    expect(document.getElementById(surface().getAttribute('aria-describedby') ?? '')?.textContent).toBe('0:45')
    await press(surface())
    expect([state(), part('length'), part('saver'), part('sound') !== null]).toEqual(['playing', null, null, true])
  })

  it('feed-video/quiet: in a low picture, the length does not show where the information is', () => {
    // jsdom has no layout: the test gives the edges of the two parts and the calls of the observers.
    const checks: (() => void)[] = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(notify: () => void) {
          checks.push(notify)
        }
        observe = () => {}
        disconnect = () => {}
      },
    )
    const { rerender } = render(
      <Post dataSaver>
        <p>Alex Kim</p>
      </Post>,
    )
    const place = () => part('length').parentElement as HTMLElement
    let text = 300
    vi.spyOn(part('length'), 'getBoundingClientRect').mockReturnValue({ top: 230, bottom: 252 } as DOMRect)
    vi.spyOn(part('information').firstElementChild as Element, 'getBoundingClientRect').mockImplementation(() => ({ top: text, bottom: 400 }) as DOMRect)
    const check = () => act(() => checks.forEach((notify) => notify()))
    check()
    expect([place().hasAttribute('data-covered'), place().className.includes('data-[covered]:invisible')]).toEqual([false, true])
    text = 251
    check()
    // Assistive technology still tells the length.
    expect([place().hasAttribute('data-covered'), document.getElementById(surface().getAttribute('aria-describedby') ?? '')?.textContent]).toEqual([true, '0:45'])
    text = 252
    check()
    expect(place().hasAttribute('data-covered')).toBe(false)
    text = 251
    check()
    // The information goes away.
    rerender(<Post dataSaver />)
    expect(place().hasAttribute('data-covered')).toBe(false)
  })

  it('feed-video/quiet: with reduced motion, no start and no label of the data saver', async () => {
    reduced = true
    show(
      <>
        <Post title="One" />
        <Post title="Two" />
      </>,
    )
    await view({ One: 1 })
    expect([state('One'), play.mock.calls.length, part('saver', 'One')]).toEqual(['poster', 0, null])
    // The press plays this video only.
    await press(surface('One'))
    await view({ One: 0, Two: 1 })
    expect([videoOf('One').paused, state('Two')]).toEqual([true, 'poster'])
  })

  it('feed-video/quiet: the option of the browser, and the option of the app comes first', async () => {
    Object.defineProperty(navigator, 'connection', { configurable: true, value: Object.assign(new EventTarget(), { saveData: true }) })
    show(
      <>
        <Post title="One" />
        <Post title="Two" dataSaver={false} />
      </>,
    )
    expect([state('One'), state('Two')]).toEqual(['poster', 'idle'])
  })

  it('feed-video/press: the picture pauses and plays, with a finger and with the keyboard', async () => {
    show(<Post />)
    await view({ [NAME]: 1 })
    expect(part('play-icon')).toBeNull()
    surface().focus()
    await userEvent.keyboard(' ')
    expect([state(), part('play-icon') !== null, surface().getAttribute('aria-label')]).toEqual(['paused', true, 'Play video'])
    await userEvent.keyboard('{Enter}')
    expect([state(), part('play-icon')]).toEqual(['playing', null])
    // The page or a different item can also stop the video.
    act(() => videoOf().pause())
    expect([state(), part('play-icon') !== null]).toEqual(['paused', true])
  })

  it('feed-video/press: with the data saver, a press before the address plays the video when the address comes', async () => {
    const [played, paused] = [vi.fn(), vi.fn()]
    const ui = (src: string | undefined) => <Post dataSaver src={src} onPlay={played} onPause={paused} />
    const { rerender } = render(ui(undefined))
    await view({ [NAME]: 1 })
    await press(surface())
    await act(async () => rerender(ui('film.webm')))
    expect([state(), videoOf().paused, played.mock.calls.length, paused.mock.calls.length]).toEqual(['waiting', false, 1, 0])
    fireEvent.playing(videoOf())
    expect(state()).toBe('playing')
    // A different address stops the video, and the post shows its poster again.
    playing.delete(videoOf())
    await act(async () => rerender(ui('next.webm')))
    expect([state(), videoOf().paused, paused.mock.calls.length]).toEqual(['poster', true, 1])
  })

  it('feed-video/start: a new address starts the new video in view', async () => {
    const { rerender } = render(<Post />)
    await view({ [NAME]: 1 })
    playing.delete(videoOf())
    await act(async () => rerender(<Post src="next.webm" />))
    expect([state(), play.mock.calls.length]).toEqual(['playing', 2])
  })

  it('feed-video/sound: the next video has the same option', async () => {
    show(
      <>
        <Post title="One" />
        <Post title="Two" />
      </>,
    )
    await view({ One: 1 })
    await press(within(post('One')).getByRole('button', { name: 'Turn on sound' }))
    expect(videoOf('One').muted).toBe(false)
    // The control of a post that is not in view shows the option.
    expect(within(post('Two')).getByRole('button', { name: 'Turn off sound' })).toBeTruthy()
    await view({ One: 0, Two: 1 })
    expect([videoOf('Two').muted, state('Two')]).toEqual([false, 'playing'])
    await press(within(post('Two')).getByRole('button', { name: 'Turn off sound' }))
    await view({ One: 1, Two: 0 })
    expect(videoOf('One').muted).toBe(true)
  })

  it('feed-video/sound: when the browser does not permit the sound, the video plays without it', async () => {
    strict = true
    setSound(true)
    show(<Post />)
    await view({ [NAME]: 1 })
    expect([state(), videoOf().muted]).toEqual(['playing', true])
    expect(screen.getByRole('button', { name: 'Turn on sound' })).toBeTruthy()
  })

  it('feed-video/sound: with an address that comes late, the video also plays without the sound', async () => {
    setSound(true)
    // With no address, the element waits, and the browser does not tell the result.
    play.mockImplementationOnce(function (this: HTMLMediaElement) {
      playing.add(this)
      return new Promise(() => {})
    })
    const { rerender } = render(<Post src={undefined} />)
    await view({ [NAME]: 1 })
    strict = true
    await act(async () => rerender(<Post />))
    expect([state(), videoOf().muted]).toEqual(['playing', true])
  })

  it('feed-video/press: when the browser permits no start, the play icon shows', async () => {
    play.mockImplementation(() => Promise.reject(new DOMException('No press', 'NotAllowedError')))
    show(<Post />)
    await view({ [NAME]: 1 })
    expect([state(), part('play-icon') !== null]).toEqual(['paused', true])
  })

  it('feed-video/progress: the video starts again at its end, and the line is not a control', async () => {
    show(<Post />)
    await view({ [NAME]: 1 })
    expect([videoOf().loop, part('progress').getAttribute('aria-hidden'), within(post()).queryByRole('slider')]).toEqual([true, 'true', null])
    expect([progress.includes('pointer-events-none'), contract.geometry['progress.height']?.value]).toEqual([true, 2])
    Object.defineProperty(videoOf(), 'duration', { configurable: true, value: 40 })
    videoOf().currentTime = 10
    await act(async () => void (await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))))
    expect((part('progress').firstElementChild as HTMLElement).style.getPropertyValue('--post-progress')).toBe('0.25')
  })

  it('feed-video/scrim: a shade behind the top, behind the information, and behind the actions', () => {
    expect(top).toContain('var(--mono-color-media-scrim)_calc(100%-var(--mono-feed-video-top-fade))')
    expect(informationShade).toContain('var(--mono-color-media-shade)_calc(100%-var(--mono-feed-video-information-fade))')
    expect(actionsOnPicture).toContain('max-mono-tablet:before:bg-mono-media-scrim')
    expect([contract.tokens['top.shade'], contract.tokens['information.shade'], contract.tokens['actions.shade']]).toEqual(['color.media.scrim', 'color.media.shade', 'color.media.scrim'])
  })

  it('feed-video/layout: the ratio of the video, and a video that is not 9:16 shows complete in a feed on a phone', () => {
    const { tokens: names } = contract
    expect([names['picture.ratio'], names['picture.ratio.square'], names['picture.ratio.portrait'], names['picture.ratio.wide']]).toEqual(['ratio.story', 'ratio.square', 'ratio.portrait', 'ratio.wide'])
    expect(Object.entries(postRatios)).toEqual(['square', 'portrait', 'story', 'wide'].map((ratio) => [ratio, `[--post-ratio:var(--mono-ratio-${ratio})]`]))
    show(
      <>
        <Post title="Alone" ratio="wide" />
        <VideoFeed label="For you">
          <Post title="One" />
          <Post title="Two" ratio="square" />
        </VideoFeed>
      </>,
    )
    const look = (name: string) => [...Object.keys(postRatios).filter((ratio) => post(name).className.includes(`--mono-ratio-${ratio})`)), post(name).className.includes('--post-fit:contain')]
    expect([look('Alone'), look('One'), look('Two')]).toEqual([
      ['wide', false],
      ['story', false],
      ['square', true],
    ])
    expect(film).toContain('[object-fit:var(--post-fit,cover)]')
  })

  it('feed-video/layout: the size of the picture, the radius in a wide window only, and the place of the actions', () => {
    expect([pictureAlone.includes('aspect-(--post-ratio)'), pictureInFeed.includes('mono-tablet:aspect-(--post-ratio)')]).toEqual([true, true])
    // The post is the container that gives the width of its picture.
    expect([postInFeed.includes('mono-tablet:[container-type:size]'), pictureInFeed.includes('mono-tablet:w-(--post-width)'), actionsInFeed.includes('--post-below')]).toEqual([true, true, true])
    expect([picture.includes('rounded-none'), picture.includes('mono-tablet:rounded-mono-lg')]).toEqual([true, true])
    expect([actionsOnPicture.includes('max-mono-tablet:absolute'), actionsOnPicture.includes('mono-tablet:relative')]).toEqual([true, true])
    // With no feed, the actions of a low picture are next to it in each window.
    expect(actionsNext).not.toContain('mono-tablet:')
  })

  it('feed-video/waiting: the spinner shows after its delay, and a press stops the wait', async () => {
    vi.useFakeTimers()
    show(<Post />)
    await view({ [NAME]: 1 })
    fireEvent.waiting(videoOf())
    expect([state(), part('center').querySelector('[data-shown]')]).toEqual(['waiting', null])
    act(() => void vi.advanceTimersByTime(tokens['duration.spinner-delay'].value.value))
    expect(part('center').querySelector('[data-shown]')).not.toBeNull()
    fireEvent.click(surface())
    expect(state()).toBe('paused')
    vi.useRealTimers()
  })

  it('feed-video/failed: the problem and Try again in the post, and the focus stays in it', async () => {
    const failed = vi.fn()
    show(
      <>
        <Post title="One" onError={failed} />
        <Post title="Two" />
      </>,
    )
    await view({ One: 1 })
    surface('One').focus()
    act(() => {
      playing.delete(videoOf('One'))
      fireEvent.error(videoOf('One'))
    })
    expect([state('One'), part('failure', 'One').textContent, surface('One'), failed.mock.calls.length]).toEqual(['failed', 'Cannot play this videoTry again', null, 1])
    const again = screen.getByRole('button', { name: 'Try again' })
    expect(document.activeElement).toBe(again)
    await press(again)
    expect([state('One'), document.activeElement]).toEqual(['playing', surface('One')])
    act(() => {
      playing.delete(videoOf('One'))
      fireEvent.error(videoOf('One'))
    })
    await view({ One: 0, Two: 1 })
    expect(state('Two')).toBe('playing')
  })

  it('feed-video/feed: the arrow keys go to the previous and to the next post, with the focus', () => {
    show(
      <VideoFeed label="For you">
        <Post title="One">
          <input aria-label="Comment" />
        </Post>
        <Post title="Two" />
        <Post title="Three" />
      </VideoFeed>,
    )
    const feed = screen.getByRole('feed')
    const scrolls: ScrollToOptions[] = []
    let at = 0
    // The feed is 800 px high, and each post fills it.
    vi.spyOn(feed, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 800 } as DOMRect)
    ;['One', 'Two', 'Three'].forEach((name, i) => vi.spyOn(post(name), 'getBoundingClientRect').mockImplementation(() => ({ top: i * 800 - at, height: 800 }) as DOMRect))
    feed.scrollTo = ((options: ScrollToOptions) => {
      scrolls.push(options)
    }) as typeof feed.scrollTo
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0)

    surface('One').focus()
    expect(fireEvent.keyDown(surface('One'), { key: 'ArrowDown' })).toBe(false)
    expect([scrolls.at(-1), document.activeElement]).toEqual([{ top: 800, behavior: 'smooth' }, surface('Two')])
    // A second key during the scroll counts from the goal of the first key.
    fireEvent.keyDown(surface('Two'), { key: 'ArrowDown' })
    expect(scrolls.at(-1)?.top).toBe(1600)
    // The last post: the feed does not move.
    fireEvent.keyDown(surface('Three'), { key: 'ArrowDown' })
    expect(scrolls).toHaveLength(2)

    clock.mockReturnValue(5000)
    at = 1600
    // The feed itself has the focus: the focus stays on it.
    feed.focus()
    fireEvent.keyDown(feed, { key: 'ArrowUp' })
    expect([scrolls.length, document.activeElement]).toEqual([3, feed])
    // A text field, a key that repeats, and a key of the browser.
    expect(fireEvent.keyDown(screen.getByLabelText('Comment'), { key: 'ArrowDown' })).toBe(true)
    fireEvent.keyDown(feed, { key: 'ArrowUp', repeat: true })
    expect(fireEvent.keyDown(feed, { key: 'ArrowUp', metaKey: true })).toBe(true)
    expect(scrolls).toHaveLength(3)
  })

  it('feed-video/failed: an arrow key to a post that failed gives the focus to Try again', () => {
    show(
      <VideoFeed label="For you">
        <Post title="One" />
        <Post title="Two" heading={<button type="button">Following</button>} />
      </VideoFeed>,
    )
    fireEvent.error(videoOf('Two'))
    // feed-video/forced-colors: Firefox keeps a text color that comes from the parent. Chrome does not, thus its test cannot see this.
    expect(post('Two').querySelector('[data-part="parts"]')?.className).toContain('forced-colors:text-[CanvasText]')
    screen.getByRole('feed').scrollTo = vi.fn() as unknown as HTMLElement['scrollTo']
    surface('One').focus()
    fireEvent.keyDown(surface('One'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(within(post('Two')).getByRole('button', { name: 'Try again' }))
  })

  it('feed-video/feed: only the post in view and the post on each side of it load', async () => {
    show(
      <VideoFeed label="For you">
        {['One', 'Two', 'Three', 'Four'].map((name) => (
          <Post key={name} title={name} poster="poster.jpg" />
        ))}
      </VideoFeed>,
    )
    const loads = () => ['One', 'Two', 'Three', 'Four'].map((name) => [videoOf(name).getAttribute('preload'), videoOf(name).hasAttribute('poster')].join(' '))
    expect(loads()).toEqual(['metadata true', 'metadata true', 'none false', 'none false'])
    await view({ One: 0, Two: 1 })
    expect(loads()).toEqual(['metadata true', 'metadata true', 'metadata true', 'none false'])
    await view({ Two: 0, Four: 1 })
    expect(loads()).toEqual(['none false', 'none false', 'metadata true', 'metadata true'])
  })

  it('feed-video/feed: the app knows the position of each new post in view', async () => {
    const changed = vi.fn()
    const Feed = ({ names, onChange = changed }: { names: string[]; onChange?: (index: number) => void }) => (
      <VideoFeed label="For you" onIndexChange={onChange}>
        {names.map((name) => (
          <Post key={name} title={name} />
        ))}
      </VideoFeed>
    )
    const { rerender } = render(<Feed names={['One', 'Two', 'Three']} />)
    // The first post of a feed that opens is not a new one.
    await view({ One: 1 })
    expect(changed).not.toHaveBeenCalled()
    await view({ One: 0, Two: 1 })
    expect(changed.mock.calls).toEqual([[1]])
    // The user goes to a different tab of the browser and comes back.
    await view({ Two: 0 })
    await view({ Two: 1 })
    expect(changed).toHaveBeenCalledTimes(1)
    await view({ One: 1, Two: 0 })
    expect(changed.mock.calls.at(-1)).toEqual([0])
    // The app adds a post before the post in view.
    rerender(<Feed names={['New', 'One', 'Two', 'Three']} />)
    expect(changed.mock.calls.at(-1)).toEqual([1])
    // The feed calls the function of the last render.
    const [calls, next] = [changed.mock.calls.length, vi.fn()]
    rerender(<Feed names={['New', 'One', 'Two', 'Three']} onChange={next} />)
    await view({ One: 0, Two: 1 })
    expect([changed.mock.calls.length, next.mock.calls]).toEqual([calls, [[2]]])
  })

  it('feed-video/feed: a control in a post that uses an arrow key keeps it', () => {
    show(
      <VideoFeed label="For you">
        <Post title="One" heading={<button type="button" onKeyDown={(event) => event.preventDefault()}>Following</button>} />
        <Post title="Two" />
      </VideoFeed>,
    )
    const scroll = vi.fn()
    screen.getByRole('feed').scrollTo = scroll as unknown as HTMLElement['scrollTo']
    fireEvent.keyDown(screen.getByRole('button', { name: 'Following' }), { key: 'ArrowDown' })
    expect(scroll).not.toHaveBeenCalled()
  })

  it('feed-video/layout: a long text takes the focus and its arrow keys, and a press on it is a press on the picture', async () => {
    // jsdom has no layout: the test gives the two heights and the call of the observer.
    let measure = () => {}
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(notify: () => void) {
          measure = notify
        }
        observe = () => {}
        disconnect = () => {}
      },
    )
    show(
      <VideoFeed label="For you">
        <Post title="One">
          <p>A long text.</p>
          <a href="#bags">Bags</a>
        </Post>
        <Post title="Two" />
      </VideoFeed>,
    )
    const scroll = vi.fn()
    screen.getByRole('feed').scrollTo = scroll as unknown as HTMLElement['scrollTo']
    expect(screen.queryByRole('group', { name: 'Information' })).toBeNull()
    const text = part('information', 'One').firstElementChild as HTMLElement
    Object.defineProperty(text, 'scrollHeight', { value: 900 })
    Object.defineProperty(text, 'clientHeight', { value: 300 })
    act(() => measure())
    expect([screen.getByRole('group', { name: 'Information' }), text.tabIndex]).toEqual([text, 0])
    // The browser scrolls the text.
    expect([fireEvent.keyDown(text, { key: 'ArrowDown' }), scroll.mock.calls.length]).toEqual([true, 0])
    await view({ One: 1 })
    await press(screen.getByText('A long text.'))
    expect(state('One')).toBe('paused')
    // A press on a link is not a press on the picture.
    await press(screen.getByRole('link', { name: 'Bags' }))
    expect(state('One')).toBe('paused')
  })

  it('feed-video/target: 44 px for each control in the two densities, and a press on a number goes to its action', () => {
    expect(actionCount).toContain('pointer-events-none')
    expect(contract.geometry['control.size']).toEqual({ value: 44, unit: 'px' })
    for (const look of [top, actions]) expect(look).toContain('[--media-button-size:var(--mono-feed-video-control-size)]')
  })

  it('feed-video/motion: with reduced motion, an arrow key shows the post immediately', () => {
    reduced = true
    show(
      <VideoFeed label="For you">
        <Post title="One" />
        <Post title="Two" />
      </VideoFeed>,
    )
    const feed = screen.getByRole('feed')
    const scroll = vi.fn()
    feed.scrollTo = scroll as unknown as typeof feed.scrollTo
    fireEvent.keyDown(feed, { key: 'ArrowDown' })
    expect(scroll.mock.calls[0]?.[0]).toMatchObject({ behavior: 'instant' })
  })

  it('feed-video/moment: a press and the sound emit a moment, and a scroll emits nothing', async () => {
    show(<Post />)
    await view({ [NAME]: 1 })
    await view({ [NAME]: 0 })
    await view({ [NAME]: 1 })
    expect(moments).toEqual([])
    await press(surface())
    await press(surface())
    await press(part('sound'))
    await press(part('sound'))
    expect(moments.map(({ source, moment, variant }) => [source, moment, variant])).toEqual([
      ['feed-video', 'press', undefined],
      ['feed-video', 'press', undefined],
      ['feed-video', 'toggle', 'on'],
      ['feed-video', 'toggle', 'off'],
    ])
  })

  it('feed-video/moment: an action with two states emits toggle, and a different action emits press', async () => {
    const onClick = vi.fn()
    const actions = (
      <>
        <FeedAction label="Save" icon={<svg />} pressedIcon={<svg />} pressed={false} onClick={onClick} />
        <FeedAction label="Follow" icon={<svg />} pressed onClick={onClick} />
        <FeedAction label="Share" icon={<svg />} onClick={onClick} />
      </>
    )
    show(<Post actions={actions} />)
    for (const name of ['Save', 'Follow', 'Share']) await press(screen.getByRole('button', { name }))
    expect(moments.map(({ source, moment, variant }) => [source, moment, variant])).toEqual([
      ['feed-video', 'toggle', 'on'],
      ['feed-video', 'toggle', 'off'],
      ['icon-button', 'press', undefined],
    ])
    expect(onClick).toHaveBeenCalledTimes(3)
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-pressed')).slice(-3)).toEqual(['false', 'true', null])
  })

  it('feed-video/moment: no haptic, and no sound but the video', async () => {
    const feedback = watchFeedback()
    show(<Post />)
    await view({ [NAME]: 1 })
    await press(part('sound'))
    // The element of this test never plays, thus each press on the picture starts it.
    await press(surface())
    await press(surface())
    expect(feedback.calls).toEqual(['play', 'play', 'play'])
  })

  it('feed-video/role: a translation that is missing keeps the English text', () => {
    show(<Post messages={{ play: undefined, soundOn: 'Son activ\u00e9' }} />)
    expect(within(post()).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Play video', 'Son activ\u00e9'])
  })

  it('the last post that goes away stops the observer, and the server gives the post with no error', async () => {
    const { unmount } = show(<Post />)
    const observer = Observer.last
    await view({ [NAME]: 1 })
    const video = videoOf()
    unmount()
    expect([observer?.elements.size, video.paused]).toEqual([0, true])
    expect(renderToString(<Post dataSaver />)).toContain('Play video')
  })
})
