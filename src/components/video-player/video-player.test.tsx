// The tests of the Video player. Each name starts with the id of a clause of ir/contracts/video-player.json. jsdom has no
// media: the tests give a simple element that plays, pauses, and sends the events. The browser test plays a real video.
import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { tokens } from '@monorithm/react/tokens/values'
import { stopPlayback } from '../audio-player/audio-player.exclusive'
import { VideoPlayer, type VideoPlayerProps } from './video-player'
import { bar, captionPanel, center, centerButton, container as containerClass, replay, wideOnly } from './video-player.variants'

const contract = loadContract('video-player')
const HIDE = tokens['duration.controls'].value.value
const CAPTIONS = { src: 'captions.vtt', language: 'en' }

let playing: WeakSet<HTMLMediaElement>
let finished: WeakSet<HTMLMediaElement>
let play: ReturnType<typeof vi.spyOn>
let load: ReturnType<typeof vi.spyOn>
let moments: MomentEvent[]

/** The simple text track of the page. */
class Track extends EventTarget {
  mode = 'disabled'
  activeCues: { text: string }[] = []
}
let track: Track

beforeEach(() => {
  playing = new WeakSet()
  finished = new WeakSet()
  moments = []
  track = new Track()
  vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(function (this: HTMLMediaElement) {
    return !playing.has(this)
  })
  vi.spyOn(HTMLMediaElement.prototype, 'ended', 'get').mockImplementation(function (this: HTMLMediaElement) {
    return finished.has(this)
  })
  // A move of the element away from its end also ends this state.
  const position = new WeakMap<HTMLMediaElement, number>()
  vi.spyOn(HTMLMediaElement.prototype, 'currentTime', 'get').mockImplementation(function (this: HTMLMediaElement) {
    return position.get(this) ?? 0
  })
  vi.spyOn(HTMLMediaElement.prototype, 'currentTime', 'set').mockImplementation(function (this: HTMLMediaElement, time: number) {
    if (time !== position.get(this)) finished.delete(this)
    position.set(this, time)
  })
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    playing.add(this)
    finished.delete(this)
    fireEvent.play(this)
    fireEvent.playing(this)
    return Promise.resolve()
  })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    if (!playing.has(this)) return
    playing.delete(this)
    fireEvent.pause(this)
  })
  // A new address stops an element that had one, and the browser sends no event.
  const { setAttribute } = Element.prototype
  vi.spyOn(HTMLMediaElement.prototype, 'setAttribute').mockImplementation(function (this: HTMLMediaElement, name: string, value: string) {
    if (name === 'src' && this.hasAttribute('src')) playing.delete(this)
    setAttribute.call(this, name, value)
  })
  // A new load stops the element and puts it back to the start.
  load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(function (this: HTMLMediaElement) {
    playing.delete(this)
    this.currentTime = 0
  })
  Object.defineProperty(HTMLTrackElement.prototype, 'track', { configurable: true, get: () => track })
  // jsdom has no pointer events with these fields.
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLTrackElement.prototype, 'track')
  Reflect.deleteProperty(document, 'fullscreenEnabled')
  Reflect.deleteProperty(document, 'fullscreenElement')
})

const Player = (props: Partial<VideoPlayerProps>) => (
  <MomentProvider onMoment={(m) => moments.push(m)}>
    <VideoPlayer src="film.webm" title="The workshop" duration={45} locale="en" {...props} />
  </MomentProvider>
)
const player = (name = 'The workshop') => screen.getByRole('group', { name })
const videoOf = (name?: string) => player(name).querySelector('video') as HTMLVideoElement
const button = (name: string) => screen.getByRole('button', { name })
const part = (name: string) => player().querySelector(`[data-part="${name}"]`) as HTMLElement
const slider = () => screen.getByRole('slider', { name: 'Seek' }) as HTMLInputElement
const shown = () => player().getAttribute('data-controls')
const time = () => part('time').textContent
/** The names of the moments and their variants. */
const emitted = () => moments.map(({ moment, variant, source }) => [source, moment, variant].filter(Boolean).join(' '))
const moveTo = (el: HTMLVideoElement, seconds: number) => {
  el.currentTime = seconds
  fireEvent.timeUpdate(el)
}
/** The end of the video, as the browser sends it. */
const end = (el: HTMLVideoElement) => {
  playing.delete(el)
  finished.add(el)
  fireEvent.pause(el)
  fireEvent.ended(el)
}
const fail = (el: HTMLVideoElement) => {
  playing.delete(el)
  fireEvent.error(el)
}
/** A pointer event with its fields. jsdom does not give them. */
const point = (type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerLeave', el: Element, fields: { pointerType?: string; clientX?: number } = {}) => {
  const event = createEvent[type](el, { bubbles: true })
  for (const [key, value] of Object.entries({ pointerType: 'mouse', clientX: 0, clientY: 0, button: 0, pointerId: 1, ...fields })) Object.defineProperty(event, key, { value })
  fireEvent(el, event)
}
const tap = (el: Element, pointerType = 'touch') => {
  point('pointerDown', el, { pointerType })
  point('pointerUp', el, { pointerType })
  fireEvent.click(el)
}
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('VideoPlayer', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      ['role', 'no-autoplay', 'one-item', 'controls', 'hide', 'press', 'keys', 'timeline', 'captions', 'captions-size', 'full-screen', 'waiting', 'ended', 'failed', 'size', 'motion', 'moment', 'forced-colors'].map(
        (c) => `video-player/${c}`,
      ),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('video-player/role: a group with the name of the video, and controls with the name of their action', async () => {
    render(<Player captions={CAPTIONS} />)
    const names = within(player())
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'))
    expect(names).toEqual(['Play video', 'Turn off sound', 'Captions', 'Full screen'])
    await userEvent.click(button('Play video'))
    await userEvent.click(button('Turn off sound'))
    await userEvent.click(button('Captions'))
    expect([button('Pause video'), button('Turn on sound')]).toHaveLength(2)
    expect(button('Captions').getAttribute('aria-pressed')).toBe('true')
    // The video has no name, thus it is not a stop of the Tab key.
    expect(videoOf().getAttribute('tabindex')).toBe('-1')
  })

  it('video-player/role: axe finds no violation, at the start and after a failure', async () => {
    const { container } = render(
      <div>
        <Player captions={CAPTIONS} />
        <Player title="The market" />
      </div>,
    )
    fail(videoOf('The market'))
    expect(await violations(container)).toEqual([])
  })

  it('video-player/no-autoplay: the element has no autoplay, and loads only its metadata', () => {
    render(<Player poster="poster.jpg" />)
    const video = videoOf()
    expect([video.autoplay, video.getAttribute('preload'), video.getAttribute('poster'), video.hasAttribute('playsinline')]).toEqual([false, 'metadata', 'poster.jpg', true])
    expect(play).not.toHaveBeenCalled()
  })

  it('video-player/one-item: the video with sound that played before stops, and a video with no sound does not stop it', () => {
    const paused = vi.fn()
    render(
      <>
        <Player title="One" onPause={paused} />
        <Player title="Two" />
      </>,
    )
    const [one, two] = [videoOf('One'), videoOf('Two')]
    const press = (name: string, label: string) => fireEvent.click(within(player(name)).getByRole('button', { name: label }))
    press('One', 'Play video')
    moveTo(one, 7)
    // The second video has no sound, thus the two play.
    press('Two', 'Turn off sound')
    fireEvent.volumeChange(two)
    press('Two', 'Play video')
    expect([one.paused, two.paused]).toEqual([false, false])
    // Its sound comes on, thus the first video stops.
    press('Two', 'Turn on sound')
    fireEvent.volumeChange(two)
    expect([one.paused, one.currentTime, two.paused, paused.mock.calls.length]).toEqual([true, 7, false, 1])
    act(stopPlayback)
    expect(two.paused).toBe(true)
  })

  it('video-player/controls: they show before the first play, on pause, with a pointer that moves, and with the keyboard focus', () => {
    vi.useFakeTimers()
    render(<Player />)
    expect(shown()).toBe('shown')
    fireEvent.click(button('Play video'))
    wait(HIDE)
    expect(shown()).toBe('hidden')
    point('pointerMove', videoOf(), { clientX: 20 })
    expect(shown()).toBe('shown')
    wait(HIDE)
    fireEvent.click(button('Pause video'))
    wait(HIDE)
    expect(shown()).toBe('shown')
    // The focus is in the look: the class reads the focus of a control in the player.
    expect(containerClass).toContain('data-[controls=hidden]:not-has-[:focus-visible]:[--player-opacity:0]')
  })

  it('video-player/controls: the icon of a control is the icon of its action', () => {
    render(<Player />)
    const icon = (name: string) => part(name)?.querySelector('[data-current] [data-icon]')?.getAttribute('data-icon')
    const icons = () => [icon('play'), icon('sound')]
    expect([...icons(), icon('play-large')]).toEqual(['play', 'volume', 'play-filled'])
    fireEvent.click(part('play'))
    fireEvent.click(part('sound'))
    expect(icons()).toEqual(['pause', 'mute'])
    act(() => end(videoOf()))
    expect(icons()).toEqual(['replay', 'mute'])
  })

  it('video-player/hide: a press on the picture gives the focus to the player, not to the video', () => {
    render(<Player />)
    // fireEvent gives false when the default action is stopped. A focus on the video would keep the controls after a key.
    expect([fireEvent.mouseDown(videoOf()), document.activeElement === player()]).toEqual([false, true])
  })

  it('video-player/hide: 3 seconds with no movement, or a pointer that leaves the player', () => {
    vi.useFakeTimers()
    expect(HIDE).toBe(3000)
    render(<Player />)
    fireEvent.click(button('Play video'))
    wait(2000)
    point('pointerMove', videoOf(), { clientX: 20 })
    wait(HIDE - 1)
    expect(shown()).toBe('shown')
    wait(1)
    expect(shown()).toBe('hidden')
    // The browser sends the same position again when the pointer goes away. This is not a movement.
    point('pointerMove', videoOf(), { clientX: 20 })
    expect(shown()).toBe('hidden')
    point('pointerMove', videoOf(), { clientX: 21 })
    // React gives pointerleave from the event pointerout.
    fireEvent.pointerLeave(player())
    expect(shown()).toBe('hidden')
    // A hidden control takes no press, and the pointer goes away.
    expect(containerClass).toContain('[--player-events:none]')
    expect(containerClass).toContain('data-[controls=hidden]:cursor-none')
    expect([bar, centerButton].every((c) => c.includes('var(--player-events,auto)'))).toBe(true)
  })

  it('video-player/press: a click plays and pauses, and a tap shows and removes the controls', () => {
    vi.useFakeTimers()
    render(<Player />)
    const video = videoOf()
    tap(video, 'mouse')
    expect(video.paused).toBe(false)
    expect(part('play-large')).toBeNull()
    tap(video, 'mouse')
    expect(video.paused).toBe(true)

    // A finger: the button at the center plays and pauses, and the picture has the controls.
    tap(part('play-large'))
    expect([video.paused, shown()]).toEqual([false, 'shown'])
    tap(video)
    expect([video.paused, shown()]).toEqual([false, 'hidden'])
    tap(video)
    expect([video.paused, shown()]).toEqual([false, 'shown'])
    tap(part('play-large'))
    expect(video.paused).toBe(true)
    // The keyboard and assistive technology have this control one time, in the bar.
    expect(screen.getAllByRole('button', { name: 'Play video' })).toHaveLength(1)
  })

  it('video-player/keys: each key, only with the focus in the player', () => {
    const full = vi.fn(() => Promise.resolve())
    HTMLElement.prototype.requestFullscreen = full
    render(
      <>
        <Player captions={CAPTIONS} />
        <button type="button">Other</button>
      </>,
    )
    const video = videoOf()
    const key = (name: string, fields = {}, target: Element = player()) => fireEvent.keyDown(target, { key: name, ...fields })
    key('k')
    expect(video.paused).toBe(false)
    // The page does not scroll: the player stops the action of the browser.
    expect(key(' ')).toBe(false)
    expect(video.paused).toBe(true)
    key('m')
    expect(video.muted).toBe(true)
    key('ArrowRight')
    key('ArrowRight')
    key('ArrowLeft')
    expect(video.currentTime).toBe(5)
    key('c')
    expect(button('Captions').getAttribute('aria-pressed')).toBe('true')
    key('F')
    expect(full).toHaveBeenCalledOnce()
    // A key of the browser, a key that repeats, and a key with no function.
    expect([key('k', { metaKey: true }), key('k', { ctrlKey: true }), key('x')]).toEqual([true, true, true])
    key('k', { repeat: true })
    expect(video.paused).toBe(true)
    // The K key of an Arabic keyboard gives a different letter.
    key('\u0646', { code: 'KeyK' })
    expect(video.paused).toBe(false)
    // On a button, Space presses the button.
    expect(key(' ', {}, button('Turn on sound'))).toBe(true)
    expect(video.paused).toBe(false)
    // With the focus out of the player, a key does nothing.
    key('k', {}, button('Other'))
    expect(video.paused).toBe(false)
    Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen')
  })

  it('video-player/keys: after a press at the center, the player has the focus', () => {
    render(<Player />)
    tap(part('play-large'), 'mouse')
    expect(document.activeElement).toBe(player())
  })

  it('video-player/timeline: a slider with the time, the loaded part, and the keys', () => {
    render(<Player />)
    const video = videoOf()
    vi.spyOn(video, 'buffered', 'get').mockReturnValue({ length: 1, start: () => 0, end: () => 27 } as unknown as TimeRanges)
    moveTo(video, 14)
    expect([slider().getAttribute('aria-valuetext'), slider().max, time()]).toEqual(['0:14 of 0:45', '45', '0:14 / 0:45'])
    const line = part('timeline')
    expect([Number(line.style.getPropertyValue('--player-played')).toFixed(3), line.style.getPropertyValue('--player-loaded')]).toEqual(['0.311', '0.6'])
    // The timeline starts at the left in each language.
    expect([line.dir, line.querySelectorAll('[data-part]').length]).toEqual(['ltr', 3])
    for (const [key, to] of [
      ['ArrowUp', 19],
      ['ArrowDown', 14],
      ['End', 45],
      ['Home', 0],
      // The player gives the left and right arrow keys.
      ['ArrowRight', 5],
    ] as const) {
      fireEvent.keyDown(slider(), { key })
      expect(video.currentTime).toBe(to)
    }
    // Assistive technology of a phone changes the value.
    fireEvent.change(slider(), { target: { value: '30' } })
    expect(video.currentTime).toBe(30)
  })

  it('video-player/timeline: a drag shows the time, and the release moves the video', () => {
    render(<Player />)
    const line = part('timeline')
    vi.spyOn(line, 'getBoundingClientRect').mockReturnValue({ left: 100, width: 450 } as DOMRect)
    point('pointerDown', line, { clientX: 100 })
    point('pointerMove', line, { clientX: 200 })
    expect([time(), videoOf().currentTime, document.activeElement]).toEqual(['0:10 / 0:45', 0, slider()])
    point('pointerUp', line, { clientX: 300 })
    expect([time(), videoOf().currentTime]).toEqual(['0:20 / 0:45', 20])
    // The browser takes the pointer for a scroll of the page: the time does not change.
    point('pointerDown', line, { clientX: 400 })
    fireEvent.pointerCancel(line)
    expect([time(), videoOf().currentTime]).toEqual(['0:20 / 0:45', 20])
  })

  it('video-player/timeline: with no length, it is not a control, and only the current time shows', () => {
    render(<Player duration={undefined} />)
    expect([slider().disabled, time()]).toEqual([true, '0:00'])
    Object.defineProperty(videoOf(), 'duration', { configurable: true, value: 80 })
    fireEvent.loadedMetadata(videoOf())
    expect([slider().disabled, time()]).toEqual([false, '0:00 / 1:20'])
  })

  it('video-player/controls: each control of the bar is a stop of the Tab key, also in Safari', () => {
    render(<Player captions={CAPTIONS} />)
    // Safari goes past a native control that does not have this value.
    const stops = [...player().querySelectorAll('[data-part="bar"] :is(button, input)')].map((el) => el.getAttribute('tabindex'))
    expect([stops.length > 3, new Set(stops)]).toEqual([true, new Set(['0'])])
  })

  it('video-player/controls: with no poster, a browser that stops at the length also loads the first picture', () => {
    const { rerender } = render(<Player />)
    /** The browser stops the load. 1: it knows the length only. 4: it has pictures. */
    const stopLoad = (ready: number) => {
      vi.spyOn(videoOf(), 'readyState', 'get').mockReturnValue(ready)
      fireEvent.suspend(videoOf())
      return videoOf().currentTime
    }
    expect([stopLoad(0), stopLoad(4), stopLoad(1), time()]).toEqual([0, 0, 0.001, '0:00 / 0:45'])
    // The poster of the app is there, or the user played the video: the time stays.
    videoOf().currentTime = 0
    rerender(<Player poster="poster.png" />)
    expect(stopLoad(1)).toBe(0)
    rerender(<Player />)
    videoOf().currentTime = 12
    expect(stopLoad(1)).toBe(12)
  })

  it('video-player/captions: the text of the file in the panel of the player, and only when they are on', () => {
    const changes = vi.fn()
    const { rerender } = render(<Player />)
    expect(screen.queryByRole('button', { name: 'Captions' })).toBeNull()
    rerender(<Player captions={CAPTIONS} onCaptionsChange={changes} />)
    // The browser does not load a track that is not on.
    expect([track.mode, part('captions')]).toEqual(['disabled', null])
    track.activeCues = [{ text: 'We cut the handles.' }, { text: 'Then we sew them.' }]
    fireEvent.click(button('Captions'))
    // Safari also gives the text of the start before the first play.
    expect([track.mode, part('captions')]).toEqual(['hidden', null])
    fireEvent.click(button('Play video'))
    expect([part('captions').textContent, part('captions').lang, part('captions').dir]).toEqual(['We cut the handles.\nThen we sew them.', 'en', 'auto'])
    act(() => {
      track.activeCues = []
      track.dispatchEvent(new Event('cuechange'))
    })
    expect(part('captions')).toBeNull()
    fireEvent.click(button('Captions'))
    expect([track.mode, changes.mock.calls]).toEqual(['disabled', [[true], [false]]])
    // In a small player, the caption is more important than the button at the center.
    const width = `@max-[${contract.geometry['compact.below-width']?.value}px]`
    const { value } = contract.geometry['compact.below-width'] as { value: number }
    expect(centerButton).toContain(`@max-[max(${value}px,${value / 16}rem)]:group-has-[[data-part=captions]]/player:hidden`)
    expect([center, wideOnly].every((c) => c.includes(width))).toBe(true)
  })

  it('video-player/captions-size: the numbers of the maximum agree with the geometry', () => {
    const [width, size, line] = ['compact.below-width', 'captions.compact-max-size', 'captions.compact-max-line-height'].map((name) => contract.geometry[name]?.value as number) as [number, number, number]
    expect(captionPanel).toContain(`,100cqi/${width / size}))]`)
    expect(captionPanel).toContain(`,${line / size}em)]`)
  })

  it('video-player/captions: they can be on at the start, and the player of the system shows its own', () => {
    render(<Player captions={CAPTIONS} defaultCaptions />)
    track.activeCues = [{ text: 'We cut the handles.' }]
    act(() => void track.dispatchEvent(new Event('cuechange')))
    expect([track.mode, part('captions')]).toEqual(['hidden', null])
    // A pause after the start keeps the text.
    fireEvent.click(button('Play video'))
    moveTo(videoOf(), 2)
    fireEvent.click(button('Pause video'))
    expect(part('captions').textContent).toBe('We cut the handles.')
    fireEvent(videoOf(), new Event('webkitbeginfullscreen'))
    expect([track.mode, part('captions')]).toEqual(['showing', null])
    fireEvent(videoOf(), new Event('webkitendfullscreen'))
    expect([track.mode, part('captions').textContent]).toEqual(['hidden', 'We cut the handles.'])
  })

  it('video-player/full-screen: the complete player goes to the full screen and back', () => {
    const [enter, exit] = [vi.fn(() => Promise.resolve()), vi.fn(() => Promise.resolve())]
    HTMLElement.prototype.requestFullscreen = enter
    document.exitFullscreen = exit
    render(<Player />)
    fireEvent.click(button('Full screen'))
    expect(enter.mock.contexts).toEqual([player()])
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: player() })
    fireEvent(document, new Event('fullscreenchange'))
    fireEvent.click(button('Exit full screen'))
    expect(exit).toHaveBeenCalledOnce()
    Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen')
  })

  it('video-player/full-screen: a phone opens the player of the system, and a device with none has no control', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: false })
    const { unmount } = render(<Player />)
    expect(screen.queryByRole('button', { name: 'Full screen' })).toBeNull()
    unmount()
    const enter = vi.fn()
    Object.defineProperty(HTMLVideoElement.prototype, 'webkitEnterFullscreen', { configurable: true, value: enter })
    render(<Player />)
    fireEvent.click(button('Full screen'))
    expect(enter.mock.contexts).toEqual([videoOf()])
    Reflect.deleteProperty(HTMLVideoElement.prototype, 'webkitEnterFullscreen')
  })

  it('video-player/waiting: the spinner shows after its delay, and a pause stops the wait', () => {
    vi.useFakeTimers()
    render(<Player />)
    fireEvent.click(button('Play video'))
    fireEvent.waiting(videoOf())
    const spinner = () => part('center').querySelector('[data-shown]')
    expect([player().getAttribute('data-state'), spinner()]).toEqual(['waiting', null])
    wait(tokens['duration.spinner-delay'].value.value)
    expect(spinner()).not.toBeNull()
    expect(within(part('center')).getByRole('status').textContent).toBe('Loading')
    fireEvent.click(button('Pause video'))
    expect([spinner(), player().getAttribute('data-state')]).toEqual([null, 'paused'])
  })

  it('video-player/ended: Replay at the center and in the bar', () => {
    const ended = vi.fn()
    render(<Player onEnded={ended} />)
    const video = videoOf()
    fireEvent.click(button('Play video'))
    moveTo(video, 45)
    end(video)
    expect([part('replay').textContent, shown(), ended.mock.calls.length]).toEqual(['Replay', 'shown', 1])
    fireEvent.click(button('Replay'))
    expect([video.paused, part('replay')]).toEqual([false, null])
    end(video)
    // A new position on the timeline also ends this state.
    fireEvent.keyDown(slider(), { key: 'Home' })
    expect([part('replay'), button('Play video') !== null]).toEqual([null, true])
  })

  it('video-player/ended: a move to the end shows Replay, and the app gets no onEnded', () => {
    const ended = vi.fn()
    render(<Player onEnded={ended} />)
    const video = videoOf()
    const goToEnd = () => {
      fireEvent.keyDown(slider(), { key: 'End' })
      finished.add(video)
      fireEvent.timeUpdate(video)
    }
    goToEnd()
    expect([video.currentTime, part('replay').textContent, player().getAttribute('data-state')]).toEqual([45, 'Replay', 'ended'])
    // Chrome sends the event ended at the second move.
    goToEnd()
    fireEvent.ended(video)
    expect([part('replay').textContent, ended.mock.calls.length]).toEqual(['Replay', 0])
    // Safari sends no event for a move that does not change the time.
    fireEvent.keyDown(slider(), { key: 'End' })
    expect([part('replay').textContent, button('Replay') !== null]).toEqual(['Replay', true])
    fireEvent.click(button('Replay'))
    expect([video.paused, player().getAttribute('data-state')]).toEqual([false, 'playing'])
  })

  it('video-player/timeline: Enter does not send the form around the player', () => {
    render(<Player />)
    // fireEvent gives false when the default action is stopped.
    expect(fireEvent.keyDown(slider(), { key: 'Enter' })).toBe(false)
  })

  it('video-player/failed: the problem, Try again, and the focus stays in the player', () => {
    const failed = vi.fn()
    render(<Player onError={failed} />)
    const video = videoOf()
    fireEvent.click(button('Play video'))
    moveTo(video, 12)
    button('Pause video').focus()
    fail(video)
    expect([part('failure').textContent, part('bar'), failed.mock.calls.length]).toEqual(['Cannot play this videoTry again', null, 1])
    // video-player/forced-colors: Firefox keeps a text color that comes from the parent. Chrome does not, thus its test cannot see this.
    expect(part('failure').className).toContain('forced-colors:text-[CanvasText]')
    expect(document.activeElement).toBe(button('Try again'))
    // Assistive technology hears the problem from the region of the player.
    expect([...player().children].filter((el) => el.getAttribute('role') === 'status').map((el) => el.textContent)).toEqual(['Cannot play this video'])
    fireEvent.click(button('Try again'))
    expect(load).toHaveBeenCalledOnce()
    fireEvent.loadedMetadata(video)
    // The video played before the failure, thus it plays again from the last time.
    expect([video.currentTime, video.paused, document.activeElement]).toEqual([12, false, button('Pause video')])
  })

  it('video-player/failed: after a failure during a drag, the time and the controls operate again', () => {
    vi.useFakeTimers()
    render(<Player />)
    const video = videoOf()
    const line = part('timeline')
    vi.spyOn(line, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 450 } as DOMRect)
    fireEvent.click(button('Play video'))
    point('pointerDown', line, { clientX: 100 })
    point('pointerMove', line, { clientX: 200 })
    expect(time()).toBe('0:20 / 0:45')
    // The timeline goes away, thus the release does not come.
    fail(video)
    fireEvent.click(button('Try again'))
    moveTo(video, 2)
    expect([time(), slider().value]).toEqual(['0:02 / 0:45', '2'])
    wait(HIDE)
    expect(shown()).toBe('hidden')
  })

  it('video-player/failed: the app gets no onPause for a video that failed, and a new address needs a new press', () => {
    const calls: string[] = []
    const log = { onPlay: () => calls.push('play'), onPause: () => calls.push('pause'), onError: () => calls.push('error') }
    const { rerender } = render(<Player {...log} />)
    const video = videoOf()
    fireEvent.click(button('Play video'))
    moveTo(video, 12)
    fail(video)
    // Some browsers send this event after the event error, or when a different item starts.
    fireEvent.pause(video)
    expect(calls).toEqual(['play', 'error'])
    rerender(<Player src="next.webm" {...log} />)
    fail(video)
    fireEvent.click(button('Try again'))
    fireEvent.loadedMetadata(video)
    expect([calls, video.paused, video.currentTime]).toEqual([['play', 'error', 'error'], true, 0])
  })

  it('video-player/failed: the focus of the page does not move to a player that fails', () => {
    render(
      <>
        <button type="button">Other</button>
        <Player />
      </>,
    )
    button('Other').focus()
    fail(videoOf())
    expect(document.activeElement).toBe(button('Other'))
  })

  it('video-player/size: each state has the same classes and the ratio of the language', () => {
    render(<Player />)
    const at = () => player().className
    const first = at()
    fireEvent.click(button('Play video'))
    expect(at()).toBe(first)
    end(videoOf())
    expect(at()).toBe(first)
    fail(videoOf())
    expect(at()).toBe(first)
    expect(first).toContain('aspect-(--mono-ratio-wide)')
    expect([contract.tokens['container.ratio'], contract.geometry['control.size']?.value]).toEqual(['ratio.wide', 36])
  })

  it('video-player/motion: with reduced motion, no fade and no press scale', () => {
    for (const look of [bar, centerButton]) {
      expect(look).toContain('motion-reduce:transition-none')
      expect(look).toContain('[[data-motion=reduced]_&]:transition-none')
    }
    for (const look of [centerButton, replay]) {
      expect(look).toContain('motion-reduce:[--player-press:1]')
      expect(look).toContain('[[data-motion=reduced]_&]:[--player-press:1]')
    }
  })

  it('video-player/moment: press for the actions, and toggle for the sound and the captions', () => {
    render(<Player captions={CAPTIONS} />)
    for (const name of ['Play video', 'Pause video', 'Turn off sound', 'Turn on sound', 'Captions', 'Captions']) fireEvent.click(button(name))
    expect(emitted()).toEqual(['press', 'press', 'toggle off', 'toggle on', 'toggle on', 'toggle off'].map((m) => `video-player ${m}`))
    moments = []
    // The page or the system can also pause the video. It is not an action of the user on the player.
    fireEvent.play(videoOf())
    fireEvent.pause(videoOf())
    fireEvent.keyDown(player(), { key: 'ArrowRight' })
    expect(moments).toEqual([])
  })

  it('video-player/moment: no haptic, and no sound but the video', () => {
    const feedback = watchFeedback()
    render(<Player captions={CAPTIONS} />)
    for (const name of ['Turn off sound', 'Captions', 'Play video']) fireEvent.click(button(name))
    expect(feedback.calls).toEqual(['play'])
  })

  it('video-player/role: a translation that is missing keeps the English text', () => {
    render(<Player messages={{ play: undefined, seekValue: undefined, mute: 'Couper le son' }} />)
    expect([button('Play video') !== null, button('Couper le son') !== null, slider().getAttribute('aria-valuetext')]).toEqual([true, true, '0:00 of 0:45'])
  })

  it('a new address starts in the state before the first play, and a removed player stops', () => {
    const { rerender, unmount } = render(
      <StrictMode>
        <Player />
      </StrictMode>,
    )
    const video = videoOf()
    fireEvent.click(button('Play video'))
    moveTo(video, 9)
    rerender(
      <StrictMode>
        <Player src="two.webm" duration={20} />
      </StrictMode>,
    )
    expect(time()).toBe('0:00 / 0:20')
    unmount()
    expect(video.paused).toBe(true)
  })

  it('a new address stops the video, and the app gets onPause one time', () => {
    const onPause = vi.fn()
    const { rerender } = render(<Player onPause={onPause} />)
    rerender(<Player src="next.webm" onPause={onPause} />)
    expect(onPause).not.toHaveBeenCalled()
    fireEvent.click(button('Play video'))
    rerender(<Player src="last.webm" onPause={onPause} />)
    expect([onPause.mock.calls.length, button('Play video') !== null]).toEqual([1, true])
  })

  it('video-player/press: after a press before the address, the video starts when the address comes', () => {
    const onPause = vi.fn()
    const state = () => player().getAttribute('data-state')
    const { rerender } = render(<Player src={undefined} onPause={onPause} />)
    fireEvent.click(button('Play video'))
    // The browser starts the video with no new event play.
    rerender(<Player onPause={onPause} />)
    expect([state(), button('Pause video') !== null, onPause.mock.calls.length]).toEqual(['waiting', true, 0])
    fireEvent.playing(videoOf())
    expect(state()).toBe('playing')
    fireEvent.click(button('Pause video'))
    expect([state(), onPause.mock.calls.length]).toEqual(['paused', 1])
  })

  it('video-player/press: a press is not lost when the address comes in the same task', () => {
    const calls: string[] = []
    const log = { onPlay: () => calls.push('play'), onPause: () => calls.push('pause') }
    const { rerender } = render(<Player src={undefined} {...log} />)
    // The browser stops the start, and no event comes.
    play.mockImplementationOnce(() => Promise.reject(new DOMException('', 'AbortError')))
    fireEvent.click(button('Play video'))
    expect(calls).toEqual([])
    rerender(<Player {...log} />)
    expect([calls, videoOf().paused, button('Pause video') !== null]).toEqual([['play'], false, true])
  })

  it('video-player/failed: a new video starts at 0, also when Try again of the last video did not end', () => {
    const { rerender } = render(<Player />)
    moveTo(videoOf(), 12)
    fireEvent.error(videoOf())
    fireEvent.click(button('Try again'))
    rerender(<Player src="next.webm" />)
    fireEvent.loadedMetadata(videoOf())
    expect(videoOf().currentTime).toBe(0)
  })

  it('video-player/press: a late address does not start a video that a different video stopped', () => {
    const two = (address: object) => (
      <>
        <Player title="One" {...address} />
        <Player title="Two" />
      </>
    )
    const { rerender } = render(two({ src: undefined }))
    const pressPlay = (name: string) => fireEvent.click(within(player(name)).getAllByRole('button', { name: 'Play video' })[0] as HTMLElement)
    pressPlay('One')
    pressPlay('Two')
    rerender(two({}))
    expect([videoOf('One').paused, videoOf('Two').paused]).toEqual([true, false])
  })

  it('video-player/waiting: the spinner stays when the address comes', () => {
    vi.useFakeTimers()
    const { rerender } = render(<Player src={undefined} />)
    fireEvent.click(button('Play video'))
    fireEvent.waiting(videoOf())
    wait(tokens['duration.spinner-delay'].value.value)
    const spinner = part('center').querySelector('[data-shown]')
    expect(spinner).not.toBeNull()
    rerender(<Player />)
    // A new spinner starts its delay again, and assistive technology tells it a second time.
    expect(part('center').querySelector('[data-shown]')).toBe(spinner)
  })

  it('video-player/press: when the address goes away, or a library gives a different video, the video stops and the app gets onPause one time', () => {
    const onPause = vi.fn()
    const { rerender } = render(<Player onPause={onPause} />)
    const video = videoOf()
    const state = () => [player().getAttribute('data-state'), video.paused, time(), onPause.mock.calls.length]
    fireEvent.click(button('Play video'))
    moveTo(video, 9)
    rerender(<Player src={undefined} onPause={onPause} />)
    expect(state()).toEqual(['paused', true, '0:00 / 0:45', 1])
    fireEvent.click(button('Play video'))
    moveTo(video, 9)
    // The browser stops the video, and sends no event pause.
    playing.delete(video)
    fireEvent(video, new Event('emptied'))
    expect(state()).toEqual(['paused', true, '0:00 / 0:45', 2])
    // The load of Try again also sends this event.
    fireEvent(video, new Event('emptied'))
    expect(onPause).toHaveBeenCalledTimes(2)
    // The new video waits for a press.
    const starts = play.mock.calls.length
    rerender(<Player src="next.webm" onPause={onPause} />)
    fireEvent.canPlay(video)
    expect([play.mock.calls.length, video.paused]).toEqual([starts, true])
  })

  it('video-player/timeline: a form around the player does not get the time', () => {
    render(
      <form aria-label="Post">
        <Player />
      </form>,
    )
    expect([...new FormData(screen.getByRole('form') as HTMLFormElement)]).toEqual([])
  })

  it('the server gives the player with its controls and with no error', () => {
    const html = renderToString(<Player captions={CAPTIONS} />)
    expect(html).toContain('aria-label="Full screen"')
    expect(html).toContain('0:45')
  })
})
