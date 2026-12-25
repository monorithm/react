// The tests of the Audio player. Each name starts with the id of a clause of ir/contracts/audio-player.json. jsdom has
// no media: the tests give a simple element that plays, pauses, and sends the events. The browser test plays real sound.
import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { AudioPlayer } from './audio-player'
import { stopPlayback } from './audio-player.exclusive'
import { BARS, barsOf } from './audio-player.peaks'
import { formatTime } from './audio-player.time'
import { container as containerClass, playButton, waveBars } from './audio-player.variants'

const contract = loadContract('audio-player')
const PEAKS = Array.from({ length: 72 }, (_, i) => (i % 9) / 8)

let playing: WeakSet<HTMLMediaElement>
let play: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  vi.restoreAllMocks()
  playing = new WeakSet()
  vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(function (this: HTMLMediaElement) {
    return !playing.has(this)
  })
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    playing.add(this)
    fireEvent.play(this)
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
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(function (this: HTMLMediaElement) {
    playing.delete(this)
    this.currentTime = 0
  })
})

const audioOf = (name: string) => screen.getByRole('group', { name }).querySelector('audio') as HTMLAudioElement
const button = (name: string) => screen.getByRole('button', { name })
const timeOf = (container: HTMLElement) => container.querySelector('[data-part="time"]')?.textContent
const played = (container: HTMLElement) => container.querySelectorAll('[data-part="bar"][data-played]').length
/** The element moves to a time, as during play. */
const moveTo = (el: HTMLAudioElement, time: number) => {
  el.currentTime = time
  fireEvent.timeUpdate(el)
}

describe('AudioPlayer', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      ['role', 'no-autoplay', 'one-item', 'waveform', 'seek', 'direction', 'time', 'end', 'speed', 'loading', 'failed', 'size', 'keyboard', 'density', 'motion', 'moment', 'forced-colors'].map(
        (c) => `audio-player/${c}`,
      ),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('audio-player/role: a group with the name of the item, and a control with the name of its action', async () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} />)
    const group = screen.getByRole('group', { name: 'Voice note' })
    await userEvent.click(within(group).getByRole('button', { name: 'Play audio' }))
    await userEvent.click(within(group).getByRole('button', { name: 'Pause audio' }))
    expect(within(group).getByRole('button', { name: 'Play audio' })).toBeTruthy()
  })

  it('audio-player/role: axe finds no violation, ready and failed', async () => {
    const { container } = render(
      <div>
        <AudioPlayer src="1.mp3" title="Voice note" duration={42} peaks={PEAKS} />
        <AudioPlayer src="2.mp3" title="Podcast" />
      </div>,
    )
    fireEvent.error(audioOf('Podcast'))
    expect(await violations(container)).toEqual([])
  })

  it('audio-player/no-autoplay: the element has no autoplay, and loads only its metadata', () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} />)
    const audio = audioOf('Voice note')
    expect(audio.autoplay).toBe(false)
    expect(audio.getAttribute('preload')).toBe('metadata')
    expect(play).not.toHaveBeenCalled()
  })

  it('audio-player/one-item: the item that played before stops, and keeps its time', async () => {
    const onPause = vi.fn()
    render(
      <div>
        <AudioPlayer src="1.mp3" title="First" duration={42} onPause={onPause} />
        <AudioPlayer src="2.mp3" title="Second" duration={30} />
      </div>,
    )
    await userEvent.click(within(screen.getByRole('group', { name: 'First' })).getByRole('button', { name: 'Play audio' }))
    moveTo(audioOf('First'), 12)
    await userEvent.click(within(screen.getByRole('group', { name: 'Second' })).getByRole('button', { name: 'Play audio' }))
    expect(audioOf('First').paused).toBe(true)
    expect(onPause).toHaveBeenCalledTimes(1)
    expect(timeOf(screen.getByRole('group', { name: 'First' }))).toBe('0:12')
    expect(audioOf('Second').paused).toBe(false)
    act(() => stopPlayback())
    expect(audioOf('Second').paused).toBe(true)
  })

  it('audio-player/waveform: the played part of the bars is strong, the remaining part is faint', () => {
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={40} peaks={PEAKS} />)
    expect(container.querySelectorAll('[data-part="bar"]')).toHaveLength(BARS)
    expect(played(container)).toBe(0)
    moveTo(audioOf('Voice note'), 20)
    expect(played(container)).toBe(BARS / 2)
    const cls = container.querySelector('[data-part="bar"]')?.className
    expect(cls).toContain('--mono-color-role-fg-faint')
    expect(cls).toContain('data-[played]:[--bar-color:var(--mono-color-role-fg-strong)]')
  })

  it('audio-player/waveform: with no waveform data, one line shows the two parts', () => {
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={40} />)
    moveTo(audioOf('Voice note'), 10)
    const line = container.querySelector('[data-part="line-played"]') as HTMLElement
    expect(line.style.getPropertyValue('--audio-fraction')).toBe('0.25')
  })

  it('audio-player/waveform: a bar has the largest peak of its part, from 0 to 1', () => {
    expect(barsOf([0.1, 0.9, 0.2, 0.3], 2)).toEqual([0.9, 0.3])
    expect(barsOf([0.5], 3)).toEqual([0.5, 0.5, 0.5])
    expect(barsOf([2, -1, Number.NaN], 3)).toEqual([1, 0, 0])
    expect(barsOf([0.5, Infinity], 1)).toEqual([0.5])
    expect(barsOf([])).toEqual([])
  })

  it('audio-player/waveform: the peaks can be a typed array, with millions of values', () => {
    // One bar has 277,777 values. A call of a function cannot take this number of values.
    const peaks = new Float32Array(20_000_000)
    peaks[0] = 0.5
    peaks[peaks.length - 1] = 0.25
    const bars = barsOf(peaks)
    expect([bars.length, bars[0], bars[1], bars.at(-1)]).toEqual([BARS, 0.5, 0, 0.25])
  })

  it('audio-player/waveform: the player reads the peaks one time, and not at each change of the time', () => {
    let reads = 0
    const peaks = new Proxy([0.5, 1], {
      get: (list, key) => {
        if (key === '0') reads += 1
        return Reflect.get(list, key)
      },
    })
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={40} peaks={peaks} />)
    const first = reads
    moveTo(audioOf('Voice note'), 20)
    expect([played(container), first, reads]).toEqual([BARS / 2, BARS / 2, BARS / 2])
  })

  it('audio-player/waveform: the peaks can come later', () => {
    const item = (peaks?: number[]) => <AudioPlayer src="note.mp3" title="Voice note" duration={40} peaks={peaks} />
    const { container, rerender } = render(item())
    const bars = () => [...container.querySelectorAll<HTMLElement>('[data-part="bar"]')].map((bar) => bar.style.height)
    expect(bars()).toEqual([])
    rerender(item([0.5, 1]))
    expect([bars().length, bars()[0], bars().at(-1)]).toEqual([BARS, '50%', '100%'])
    rerender(item([1, 0.5]))
    expect([bars()[0], bars().at(-1)]).toEqual(['100%', '50%'])
  })

  it('audio-player/seek: the waveform is a slider with the time as text, and the keys move it', async () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} />)
    const audio = audioOf('Voice note')
    const slider = screen.getByRole<HTMLInputElement>('slider', { name: 'Seek' })
    moveTo(audio, 14)
    expect([slider.value, slider.max, slider.getAttribute('aria-valuetext')]).toEqual(['14', '42', '0:14 of 0:42'])
    act(() => slider.focus())
    await userEvent.keyboard('{ArrowRight}')
    expect(audio.currentTime).toBe(19)
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(audio.currentTime).toBe(9)
    await userEvent.keyboard('{Home}{ArrowLeft}')
    expect(audio.currentTime).toBe(0)
    await userEvent.keyboard('{End}')
    expect(audio.currentTime).toBe(42)
  })

  it('audio-player/seek: Enter does not send the form around the player', () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} />)
    // fireEvent gives false when the default action is stopped.
    expect(fireEvent.keyDown(screen.getByRole('slider'), { key: 'Enter' })).toBe(false)
  })

  it('audio-player/seek: a form around the player does not get the time', () => {
    render(
      <form aria-label="Post">
        <AudioPlayer src="note.mp3" title="Voice note" duration={42} />
      </form>,
    )
    expect([...new FormData(screen.getByRole('form') as HTMLFormElement)]).toEqual([])
  })

  it('audio-player/seek: assistive technology changes the value of the slider', () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} />)
    fireEvent.change(screen.getByRole('slider'), { target: { value: '21' } })
    expect(audioOf('Voice note').currentTime).toBe(21)
  })

  it('audio-player/seek: with no known length, the waveform is not a control', () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" />)
    expect((screen.getByRole('slider') as HTMLInputElement).disabled).toBe(true)
  })

  it('audio-player/direction: the timeline is left to right in each language', () => {
    const { container } = render(
      <div dir="rtl">
        <AudioPlayer src="note.mp3" title="Voice note" duration={42} />
      </div>,
    )
    expect(container.querySelector('[data-part="waveform"]')?.getAttribute('dir')).toBe('ltr')
    expect(containerClass).toContain('ps-(--mono-audio-player-container-padding-start)')
  })

  it('audio-player/time: the length before the first play, then the current time', async () => {
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={62} />)
    expect(timeOf(container)).toBe('1:02')
    await userEvent.click(button('Play audio'))
    expect(timeOf(container)).toBe('0:00')
    moveTo(audioOf('Voice note'), 7.9)
    expect(timeOf(container)).toBe('0:07')
    const time = container.querySelector('[data-part="time"]') as HTMLElement
    expect(time.className).toContain('tabular-nums')
    expect(time.style.getPropertyValue('--audio-time-width')).toBe('4ch')
  })

  it('audio-player/time: the length of the file replaces the length of the app, unless the file has none', () => {
    const { container } = render(<AudioPlayer src="note.webm" title="Voice note" duration={10} />)
    const audio = audioOf('Voice note')
    const duration = vi.spyOn(audio, 'duration', 'get').mockReturnValue(Number.POSITIVE_INFINITY)
    fireEvent.loadedMetadata(audio)
    expect(timeOf(container)).toBe('0:10')
    duration.mockReturnValue(12)
    fireEvent.durationChange(audio)
    expect(timeOf(container)).toBe('0:12')
  })

  it('audio-player/time: the text of a time', () => {
    expect([0, 7.9, 723, 3723].map((s) => formatTime(s, 'en'))).toEqual(['0:00', '0:07', '12:03', '1:02:03'])
    expect([Number.NaN, Number.POSITIVE_INFINITY, -3].map((s) => formatTime(s, 'en'))).toEqual(['0:00', '0:00', '0:00'])
    expect(formatTime(67, 'ar-EG')).toBe('\u0661:\u0660\u0667')
  })

  it('audio-player/end: at the end, the player goes back to the start', async () => {
    const [onEnded, onPause] = [vi.fn(), vi.fn()]
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} onEnded={onEnded} onPause={onPause} />)
    const audio = audioOf('Voice note')
    await userEvent.click(button('Play audio'))
    moveTo(audio, 42)
    vi.spyOn(audio, 'ended', 'get').mockReturnValue(true)
    act(() => audio.pause())
    fireEvent.ended(audio)
    expect(audio.currentTime).toBe(0)
    expect(timeOf(container)).toBe('0:42')
    expect(button('Play audio')).toBeTruthy()
    expect(onEnded).toHaveBeenCalledTimes(1)
    expect(onPause).not.toHaveBeenCalled()
  })

  it('audio-player/end: an item that does not play stays at its end, also when the browser sends the event ended', async () => {
    const onEnded = vi.fn()
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} onEnded={onEnded} />)
    const audio = audioOf('Voice note')
    vi.spyOn(audio, 'ended', 'get').mockImplementation(() => audio.currentTime === 42)
    const goToEnd = async () => {
      act(() => screen.getByRole('slider').focus())
      await userEvent.keyboard('{End}{End}')
      fireEvent.ended(audio)
      return (screen.getByRole('slider') as HTMLInputElement).value
    }
    expect(await goToEnd()).toBe('42')
    // The same after a pause.
    await userEvent.keyboard('{Home}')
    await userEvent.click(button('Play audio'))
    await userEvent.click(button('Pause audio'))
    expect(await goToEnd()).toBe('42')
    expect(onEnded).not.toHaveBeenCalled()
  })

  it('a new address stops the item, and the app gets onPause one time', async () => {
    const onPause = vi.fn()
    const { rerender } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} onPause={onPause} />)
    rerender(<AudioPlayer src="next.mp3" title="Voice note" duration={42} onPause={onPause} />)
    expect(onPause).not.toHaveBeenCalled()
    await userEvent.click(button('Play audio'))
    rerender(<AudioPlayer src="last.mp3" title="Voice note" duration={42} onPause={onPause} />)
    expect(onPause).toHaveBeenCalledTimes(1)
    expect(button('Play audio')).toBeTruthy()
  })

  it('audio-player/loading: after a press before the address, the item starts when the address comes', async () => {
    const onPause = vi.fn()
    // An app that has no types can give the address later.
    const item = (src?: string) => <AudioPlayer src={src as string} title="Voice note" duration={42} onPause={onPause} />
    const { container, rerender } = render(item())
    await userEvent.click(button('Play audio'))
    // The browser starts the item with no new event play. The sound comes later. A new spinner would start its delay again.
    const spinner = container.querySelector('[data-part="spinner"]')
    rerender(item('note.mp3'))
    expect([spinner !== null, container.querySelector('[data-part="spinner"]') === spinner]).toEqual([true, true])
    expect(screen.getByRole('group').dataset.state).toBe('loading')
    fireEvent.playing(audioOf('Voice note'))
    expect(onPause).not.toHaveBeenCalled()
    await userEvent.click(button('Pause audio'))
    expect([onPause.mock.calls.length, button('Play audio') !== null]).toEqual([1, true])
  })

  it('audio-player/one-at-a-time: a late address does not start an item that a different item stopped', async () => {
    const two = (src?: string) => (
      <>
        <AudioPlayer src={src as string} title="One" duration={42} />
        <AudioPlayer src="two.mp3" title="Two" duration={42} />
      </>
    )
    const { rerender } = render(two())
    for (const name of ['One', 'Two']) await userEvent.click(within(screen.getByRole('group', { name: new RegExp(name) })).getByRole('button', { name: 'Play audio' }))
    rerender(two('one.mp3'))
    expect([audioOf('One').paused, audioOf('Two').paused]).toEqual([true, false])
  })

  it('audio-player/failed: a new item starts at 0, also when Try again of the last item did not end', async () => {
    const item = (src: string) => <AudioPlayer src={src} title="Voice note" duration={42} />
    const { rerender } = render(item('one.mp3'))
    moveTo(audioOf('Voice note'), 12)
    fireEvent.error(audioOf('Voice note'))
    await userEvent.click(button('Try again'))
    rerender(item('two.mp3'))
    fireEvent.loadedMetadata(audioOf('Voice note'))
    expect(audioOf('Voice note').currentTime).toBe(0)
  })

  it('audio-player/loading: a press is not lost when the address comes in the same task', async () => {
    const calls: string[] = []
    const item = (src?: string) => <AudioPlayer src={src as string} title="Voice note" duration={42} onPlay={() => calls.push('play')} onPause={() => calls.push('pause')} />
    const { rerender } = render(item())
    // The browser stops the start, and no event comes.
    play.mockImplementationOnce(() => Promise.reject(new DOMException('', 'AbortError')))
    await userEvent.click(button('Play audio'))
    expect(calls).toEqual([])
    rerender(item('note.mp3'))
    expect([calls, audioOf('Voice note').paused, button('Pause audio') !== null]).toEqual([['play'], false, true])
  })

  it('audio-player/loading: when the address goes away, the item stops, and the app gets onPause one time', async () => {
    const onPause = vi.fn()
    const item = (src?: string) => <AudioPlayer src={src as string} title="Voice note" duration={42} onPause={onPause} />
    const { container, rerender } = render(item('note.mp3'))
    await userEvent.click(button('Play audio'))
    moveTo(audioOf('Voice note'), 9)
    rerender(item())
    expect([audioOf('Voice note').paused, button('Play audio') !== null, timeOf(container), onPause.mock.calls.length]).toEqual([true, true, '0:42', 1])
    rerender(item('next.mp3'))
    expect([play.mock.calls.length, onPause.mock.calls.length]).toEqual([1, 1])
  })

  it('audio-player/speed: 1, 1.5, 2, and then 1 again', async () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} locale="en" />)
    const audio = audioOf('Voice note')
    const seen: [string | null, number][] = []
    for (let i = 0; i < 4; i++) {
      const speed = screen.getByRole('button', { name: /^Playback speed/ })
      seen.push([speed.getAttribute('aria-label'), audio.playbackRate])
      await userEvent.click(speed)
    }
    expect(seen).toEqual([
      ['Playback speed 1\u00d7', 1],
      ['Playback speed 1.5\u00d7', 1.5],
      ['Playback speed 2\u00d7', 2],
      ['Playback speed 1\u00d7', 1],
    ])
  })

  it('audio-player/loading: the spinner is in the control while the player waits, and a press stops the wait', async () => {
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} />)
    await userEvent.click(button('Play audio'))
    expect(container.querySelector('[data-part="spinner"]')).toBeTruthy()
    fireEvent.playing(audioOf('Voice note'))
    expect(container.querySelector('[data-part="spinner"]')).toBeNull()
    fireEvent.waiting(audioOf('Voice note'))
    expect(container.querySelector('[data-part="spinner"]')).toBeTruthy()
    await userEvent.click(button('Pause audio'))
    expect(container.querySelector('[data-part="spinner"]')).toBeNull()
    expect(button('Play audio')).toBeTruthy()
  })

  it('audio-player/loading: with no length from the app, the player waits for the length of the file', () => {
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" />)
    const audio = audioOf('Voice note')
    fireEvent.loadStart(audio)
    expect(container.querySelector('[data-part="spinner"]')).toBeTruthy()
    expect(timeOf(container)).toBe('')
    vi.spyOn(audio, 'duration', 'get').mockReturnValue(42)
    fireEvent.loadedMetadata(audio)
    expect(container.querySelector('[data-part="spinner"]')).toBeNull()
    expect(timeOf(container)).toBe('0:42')
  })

  it('audio-player/failed: the text and Try again show, and Try again loads the item and keeps the time and the focus', async () => {
    const onError = vi.fn()
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} onError={onError} />)
    const audio = audioOf('Voice note')
    /** The icon of the control is the icon of its action. */
    const icon = () => container.querySelector('[data-part="play"] [data-current] [data-icon]')?.getAttribute('data-icon')
    expect(icon()).toBe('play-filled')
    await userEvent.click(button('Play audio'))
    expect(icon()).toBe('pause')
    moveTo(audio, 14)
    fireEvent.error(audio)
    expect([onError.mock.calls.length, icon()]).toEqual([1, 'retry'])
    expect(screen.getByRole('status').textContent).toBe('Cannot play the audio. Try again.')
    expect(screen.queryByRole('slider')).toBeNull()
    await userEvent.click(button('Try again'))
    expect(audio.load).toHaveBeenCalledTimes(1)
    expect(play).toHaveBeenCalledTimes(2)
    fireEvent.loadedMetadata(audio)
    expect(audio.currentTime).toBe(14)
    expect(document.activeElement).toBe(container.querySelector('[data-part="play"]'))
  })

  it('audio-player/failed: the focus on the waveform goes to the control, because the waveform goes away', () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} peaks={PEAKS} />)
    screen.getByRole('slider').focus()
    fireEvent.error(audioOf('Voice note'))
    expect(document.activeElement).toBe(button('Try again'))
  })

  it('audio-player/failed: when the user did not press play, Try again does not start the item', async () => {
    const item = (src: string) => <AudioPlayer src={src} title="Voice note" duration={42} />
    const { rerender } = render(item('note.mp3'))
    const audio = audioOf('Voice note')
    fireEvent.error(audio)
    await userEvent.click(button('Try again'))
    expect(play).not.toHaveBeenCalled()
    // The press on play was for the item before this one.
    await userEvent.click(button('Play audio'))
    moveTo(audio, 14)
    fireEvent.error(audio)
    rerender(item('next.mp3'))
    fireEvent.error(audio)
    await userEvent.click(button('Try again'))
    fireEvent.loadedMetadata(audio)
    expect([play.mock.calls.length, audio.currentTime]).toEqual([1, 0])
  })

  it('audio-player/failed: the app gets no onPause for an item that failed', async () => {
    const calls: string[] = []
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} onPlay={() => calls.push('play')} onPause={() => calls.push('pause')} onError={() => calls.push('error')} />)
    const audio = audioOf('Voice note')
    await userEvent.click(button('Play audio'))
    fireEvent.error(audio)
    // Some browsers send this event after the event error, or when a different item starts.
    playing.delete(audio)
    fireEvent.pause(audio)
    expect(calls).toEqual(['play', 'error'])
  })

  it('audio-player/failed: after a failure during a drag, the time follows the item again', async () => {
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} peaks={PEAKS} />)
    const audio = audioOf('Voice note')
    const waveform = container.querySelector('[data-part="waveform"]') as HTMLElement
    vi.spyOn(waveform, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 420 } as DOMRect)
    // jsdom has no pointer events with these fields.
    const press = createEvent.pointerDown(waveform, { bubbles: true })
    for (const [key, value] of Object.entries({ clientX: 210, button: 0, pointerId: 1 })) Object.defineProperty(press, key, { value })
    fireEvent(waveform, press)
    expect(timeOf(container)).toBe('0:21')
    // The waveform goes away, thus the release does not come.
    fireEvent.error(audio)
    await userEvent.click(button('Try again'))
    moveTo(audio, 3)
    expect([timeOf(container), screen.getByRole<HTMLInputElement>('slider').value]).toEqual(['0:03', '3'])
  })

  it('audio-player/size: the states change the fill and the ring, not the padding or the size', () => {
    const states = containerClass.split(' ').filter((c) => c.startsWith('data-[state='))
    expect(states.every((c) => /\[--audio-(fill|ring):/.test(c))).toBe(true)
    const inButton = playButton.split(' ').filter((c) => c.startsWith('data-[state='))
    expect(inButton.every((c) => /\[--play-(fill|fill-hover|color|ring):/.test(c))).toBe(true)
  })

  it('audio-player/keyboard: Tab goes to the control, the waveform, and the speed; Space and Enter operate the buttons', async () => {
    const user = userEvent.setup()
    const { container } = render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} />)
    // Safari goes past a native control that does not have this value.
    expect([...container.querySelectorAll('button, input')].map((el) => el.getAttribute('tabindex'))).toEqual(['0', '0', '0'])
    await user.tab()
    expect(document.activeElement).toBe(button('Play audio'))
    await user.keyboard(' ')
    expect(document.activeElement).toBe(button('Pause audio'))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('slider'))
    await user.tab()
    await user.keyboard('{Enter}')
    expect(audioOf('Voice note').playbackRate).toBe(1.5)
  })

  it('audio-player/density: the sizes come from the geometry and from the minimum target of the density', () => {
    expect(contract.geometry['play.size']).toEqual({ value: 40, unit: 'px' })
    expect(playButton).toContain('size-[max(var(--mono-audio-player-play-size),var(--mono-size-target-min))]')
    expect(waveBars).toContain(`@max-[${contract.geometry['waveform.wide-from-width']?.value}px]`)
    expect(waveBars).toContain(`@max-[${contract.geometry['waveform.compact-below-width']?.value}px]`)
    expect(waveBars).toContain(`@max-[${contract.geometry['waveform.small-below-width']?.value}px]`)
  })

  it('audio-player/motion: reduced motion removes the press scale', () => {
    expect(playButton).toContain('motion-reduce:[--audio-press:1]')
    expect(playButton).toContain('[[data-motion=reduced]_&]:[--audio-press:1]')
  })

  it('audio-player/moment: press for the control, select for the speed, no haptic, and no sound but the item', async () => {
    const feedback = watchFeedback()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <AudioPlayer src="note.mp3" title="Voice note" duration={42} />
      </MomentProvider>,
    )
    await userEvent.click(button('Play audio'))
    await userEvent.click(screen.getByRole('button', { name: /^Playback speed/ }))
    fireEvent.ended(audioOf('Voice note'))
    expect(events.map((e) => [e.source, e.moment])).toEqual([
      ['audio-player', 'press'],
      ['audio-player', 'select'],
    ])
    // The one sound is the item of the player.
    expect(feedback.calls).toEqual(['play'])
  })

  it('audio-player/role: a translation that is missing keeps the English text', () => {
    render(<AudioPlayer src="note.mp3" title="Voice note" duration={42} messages={{ play: undefined, seekValue: undefined, speed: () => 'Vitesse' }} />)
    expect([button('Play audio') !== null, button('Vitesse') !== null, screen.getByRole('slider').getAttribute('aria-valuetext')]).toEqual([true, true, '0:00 of 0:42'])
  })
})
