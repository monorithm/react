// The tests of the Audio recorder. Each name starts with the id of a clause of ir/contracts/audio-recorder.json. jsdom
// has no microphone: the tests give a simple stream and a simple recorder. The browser test records real sound. The
// document gets the tokens and the geometry of the language, thus the slide reads its distance as in a browser.
import fs from 'node:fs'
import path from 'node:path'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import { EDGE } from '@monorithm/react/lib/forced-colors'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { takePlayback } from '../audio-player/audio-player.exclusive'
import { AudioRecorder, type AudioRecorderProps } from './audio-recorder'
import { reasonOf } from './audio-recorder.media'
import { microphone as microphoneClass, slideText, timeText } from './audio-recorder.variants'

const contract = loadContract('audio-recorder')
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..')

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = ['src/tokens/tokens.css', 'src/tokens/components.css'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n')
  document.head.append(style)
})

/** The recorder of the browser: it gives its events after the call, as a browser does. */
class FakeRecorder {
  static all: FakeRecorder[] = []
  static isTypeSupported = (type: string) => type.startsWith('audio/webm')
  state = 'inactive'
  mimeType: string
  data = new Blob(['sound'])
  ondataavailable?: (event: { data: Blob }) => void
  onstart?: () => void
  onstop?: () => void
  onerror?: () => void
  constructor(
    readonly stream: FakeStream,
    options?: { mimeType?: string },
  ) {
    this.mimeType = options?.mimeType ?? ''
    FakeRecorder.all.push(this)
  }
  start() {
    this.state = 'recording'
    queueMicrotask(() => this.onstart?.())
  }
  stop() {
    this.state = 'inactive'
    queueMicrotask(() => {
      this.ondataavailable?.({ data: this.data })
      this.onstop?.()
    })
  }
}

class FakeStream {
  track = { stop: vi.fn() }
  getTracks = () => [this.track]
}

let ask: ReturnType<typeof vi.fn>
let streams: FakeStream[]
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  FakeRecorder.all = []
  streams = []
  ask = vi.fn(async () => {
    const stream = new FakeStream()
    streams.push(stream)
    return stream
  })
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: ask }, configurable: true })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'mediaDevices')
})

const advance = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms).then(() => undefined))
const part = (name: string) => document.querySelector(`[data-part="${name}"]`) as HTMLElement | null
const root = () => document.querySelector('[data-mono="audio-recorder"]') as HTMLElement
const mic = () => screen.getByRole('button', { name: 'Record audio' })
const button = (name: string) => screen.getByRole('button', { name })
const finger = { pointerId: 1, pointerType: 'touch', button: 0, width: 24, height: 24, pressure: 0.5 }
const press = async (x = 300) => {
  fireEvent.pointerDown(mic(), { ...finger, clientX: x })
  await advance()
}
const slide = (x: number) => fireEvent.pointerMove(mic(), { ...finger, clientX: x })
const letGo = async () => {
  fireEvent.pointerUp(mic(), finger)
  await advance()
}

function setup(props: Partial<AudioRecorderProps> = {}, attrs: { dir?: string } = {}) {
  const calls = { onSend: vi.fn(), onStart: vi.fn(), onCancel: vi.fn(), onError: vi.fn() }
  const events: MomentEvent[] = []
  const view = render(
    <MomentProvider onMoment={(e) => events.push(e)}>
      <div {...attrs}>
        <AudioRecorder locale="en" {...calls} {...props} />
      </div>
    </MomentProvider>,
  )
  return { ...calls, ...view, events, moments: () => events.map((e) => (e.variant ? `${e.moment} ${e.variant}` : e.moment)) }
}

/** The toggle form: starts a recording, and waits for its first sound. */
const startToggle = async () => {
  fireEvent.click(mic(), { detail: 1 })
  await advance()
}

describe('AudioRecorder', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'permission', 'microphone-off', 'hold', 'slide-cancel', 'short', 'toggle', 'keyboard', 'interrupted', 'limit', 'error', 'playback', 'time',
        'density', 'motion', 'moment', 'forced-colors',
      ].map((c) => `audio-recorder/${c}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('audio-recorder/role: a group with a name, the name of the microphone, and the text of the dot', async () => {
    setup({ mode: 'toggle', label: 'Voice note' })
    expect(screen.getByRole('group', { name: 'Voice note' })).toBeTruthy()
    expect(mic()).toBeTruthy()
    expect(screen.queryByRole('img', { name: 'Recording' })).toBeNull()
    await startToggle()
    expect(screen.getByRole('img', { name: 'Recording' })).toBeTruthy()
  })

  it('audio-recorder/role: axe finds no violation at rest, during a recording, and with a problem', async () => {
    const { container } = setup({ mode: 'toggle' })
    await startToggle()
    await advance(1000)
    vi.useRealTimers()
    expect(await violations(container)).toEqual([])
    fireEvent.click(button('Cancel'))
    expect(await violations(container)).toEqual([])
    ask.mockRejectedValue(new DOMException('', 'NotAllowedError'))
    await act(async () => fireEvent.click(mic(), { detail: 1 }))
    expect(root().dataset.state).toBe('error')
    expect(await violations(container)).toEqual([])
  })

  it('audio-recorder/permission: the recorder asks only after the press', async () => {
    const { onStart } = setup({ mode: 'toggle' })
    await advance(1000)
    expect(ask).not.toHaveBeenCalled()
    await startToggle()
    expect(ask).toHaveBeenCalledTimes(1)
    expect(ask).toHaveBeenCalledWith({ audio: true })
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('audio-recorder/permission: a release before the answer cancels, and the late microphone goes off', async () => {
    let answer: (stream: FakeStream) => void = () => {}
    ask.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    const { onStart, onCancel } = setup({ mode: 'hold' })
    await press()
    expect(root().dataset.state).toBe('asking')
    await advance(2000)
    await letGo()
    const late = new FakeStream()
    answer(late)
    await advance()
    expect(late.track.stop).toHaveBeenCalledTimes(1)
    expect(FakeRecorder.all).toHaveLength(0)
    expect(root().dataset.state).toBe('hint')
    expect([onStart.mock.calls.length, onCancel.mock.calls.length]).toEqual([0, 0])
  })

  it('audio-recorder/microphone-off: after a recording, a cancel, a failure, and when the recorder goes away', async () => {
    const { unmount } = setup({ mode: 'toggle' })
    await startToggle()
    await advance(1000)
    fireEvent.click(button('Stop and send'))
    await advance()
    await startToggle()
    fireEvent.click(button('Cancel'))
    await advance()
    await startToggle()
    act(() => FakeRecorder.all.at(-1)?.onerror?.())
    await advance()
    await startToggle()
    expect(streams[3]?.track.stop).not.toHaveBeenCalled()
    unmount()
    expect(streams).toHaveLength(4)
    expect(streams.every((s) => s.track.stop.mock.calls.length > 0)).toBe(true)
    expect(FakeRecorder.all.every((r) => r.state === 'inactive')).toBe(true)
  })

  it('audio-recorder/hold: the recording continues while the finger holds, and a release sends it', async () => {
    const { onSend, onStart, onCancel } = setup({ mode: 'hold' })
    await press()
    expect(root().dataset.state).toBe('recording')
    expect(onStart).toHaveBeenCalledTimes(1)
    await advance(2400)
    expect(onSend).not.toHaveBeenCalled()
    await letGo()
    expect(onSend).toHaveBeenCalledTimes(1)
    const { blob, duration, type } = onSend.mock.calls[0]?.[0] ?? {}
    expect([blob.size, blob.type, type]).toEqual([5, 'audio/webm;codecs=opus', 'audio/webm;codecs=opus'])
    expect(duration).toBeCloseTo(2.4, 1)
    expect(root().dataset.state).toBe('idle')
    expect(onCancel).not.toHaveBeenCalled()
    // The click that a browser sends after the release starts nothing.
    fireEvent.click(mic(), { detail: 1 })
    await advance()
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('audio-recorder/hold: auto is hold when the main pointer is a finger, and toggle for each other device', () => {
    const { unmount } = setup()
    expect(root().dataset.form).toBe('toggle')
    unmount()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    setup()
    expect(root().dataset.form).toBe('hold')
  })

  it.each([
    ['ltr', 300, 205, 203],
    ['rtl', 40, 135, 137],
  ])('audio-recorder/slide-cancel: in %s, a slide of 96 px toward the start side cancels at the release', async (dir, from, before, after) => {
    const { onSend, onCancel } = setup({ mode: 'hold' }, { dir })
    await press(from)
    await advance(1000)
    slide(before)
    expect(part('slide')?.textContent).toBe('Slide to cancel')
    slide(after)
    expect(part('slide')?.textContent).toBe('Release to cancel')
    await letGo()
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onSend).not.toHaveBeenCalled()
    expect(root().dataset.state).toBe('idle')
  })

  it('audio-recorder/slide-cancel: when the finger goes back, a release sends; the end side does nothing', async () => {
    const { onSend, onCancel, moments } = setup({ mode: 'hold' })
    await press(300)
    await advance(1000)
    slide(180)
    slide(290)
    expect(part('slide')?.textContent).toBe('Slide to cancel')
    slide(500)
    expect(moments()).toEqual(['press', 'threshold on', 'threshold off'])
    await letGo()
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('audio-recorder/short: a hold of less than 500 ms sends nothing, and the hint shows for some seconds', async () => {
    const { onSend, onCancel } = setup({ mode: 'hold' })
    await press()
    await advance(400)
    await letGo()
    expect(onSend).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(part('message')?.textContent).toBe('Hold to record. Release to send.')
    expect(screen.getByRole('status').textContent).toBe('Hold to record. Release to send.')
    await advance(5000)
    expect(part('message')).toBeNull()
    expect(root().dataset.state).toBe('idle')
  })

  it('audio-recorder/short: a double press does not stop the recording', async () => {
    const { onSend } = setup({ mode: 'toggle' })
    await startToggle()
    await advance(200)
    fireEvent.click(button('Stop and send'))
    await advance(1000)
    expect(onSend).not.toHaveBeenCalled()
    expect(root().dataset.state).toBe('recording')
    fireEvent.click(button('Stop and send'))
    await advance()
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('audio-recorder/toggle: Stop and send gives the file, and Cancel gives nothing', async () => {
    const { onSend, onCancel } = setup({ mode: 'toggle' })
    await startToggle()
    await advance(1500)
    fireEvent.click(button('Cancel'))
    await advance()
    expect([onSend.mock.calls.length, onCancel.mock.calls.length]).toEqual([0, 1])
    await startToggle()
    await advance(1500)
    fireEvent.click(button('Stop and send'))
    await advance()
    expect([onSend.mock.calls.length, onCancel.mock.calls.length]).toEqual([1, 1])
    expect(mic()).toBeTruthy()
  })

  it('audio-recorder/keyboard: in the hold form, a key starts the two controls, and the focus goes there and back', async () => {
    const { onSend, moments } = setup({ mode: 'hold' })
    act(() => mic().focus())
    // The click of a key, a screen reader, or a switch has no press of a pointer.
    fireEvent.click(mic(), { detail: 0 })
    await advance(1000)
    // audio-recorder/moment: a key gives the same moment as a finger.
    expect(moments()).toEqual(['press'])
    expect(screen.queryByRole('button', { name: 'Record audio' })).toBeNull()
    expect(document.activeElement).toBe(button('Stop and send'))
    fireEvent.click(button('Stop and send'), { detail: 0 })
    await advance()
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(mic())
  })

  it('audio-recorder/keyboard: the press of a screen reader on a phone starts the two controls', async () => {
    setup({ mode: 'hold' })
    fireEvent.pointerDown(mic(), { ...finger, width: 0.33, height: 0.33, pressure: 0 })
    fireEvent.pointerUp(mic(), { ...finger, width: 0.33, height: 0.33, pressure: 0 })
    fireEvent.click(mic(), { detail: 1 })
    await advance(1000)
    expect(button('Stop and send')).toBeTruthy()
  })

  it('audio-recorder/keyboard: Escape cancels and does not go to the dialog; a repeated Enter does not press a control', async () => {
    const outside = vi.fn()
    const { onCancel } = setup({ mode: 'toggle' })
    document.addEventListener('keydown', outside)
    await startToggle()
    expect(fireEvent.keyDown(button('Stop and send'), { key: 'Enter', repeat: true })).toBe(false)
    expect(fireEvent.keyDown(button('Stop and send'), { key: 'Enter' })).toBe(true)
    outside.mockClear()
    fireEvent.keyDown(button('Stop and send'), { key: 'Escape' })
    await advance()
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(outside).not.toHaveBeenCalled()
    // At rest, Escape goes to the dialog around the recorder.
    fireEvent.keyDown(mic(), { key: 'Escape' })
    expect(outside).toHaveBeenCalledTimes(1)
    document.removeEventListener('keydown', outside)
  })

  it('audio-recorder/keyboard: at the end, the focus stays where the app put it', async () => {
    const input = document.body.appendChild(document.createElement('input'))
    setup({ mode: 'toggle', onSend: () => input.focus() })
    await startToggle()
    await advance(1000)
    fireEvent.click(button('Stop and send'))
    await advance()
    expect(document.activeElement).toBe(input)
    input.remove()
  })

  it('audio-recorder/interrupted: when the system takes the touch, the two controls show and nothing goes out', async () => {
    const { onSend, onCancel } = setup({ mode: 'hold' })
    await press()
    await advance(1000)
    fireEvent.pointerCancel(mic(), finger)
    await advance(1000)
    expect([onSend.mock.calls.length, onCancel.mock.calls.length]).toEqual([0, 0])
    expect(root().dataset.state).toBe('recording')
    fireEvent.click(button('Stop and send'))
    await advance()
    expect(onSend.mock.calls[0]?.[0].duration).toBeCloseTo(2, 1)
  })

  it('audio-recorder/limit: at the maximum length the recording stops, and it waits for the user', async () => {
    const { onSend } = setup({ mode: 'toggle', maxDuration: 3 })
    await startToggle()
    await advance(8000)
    expect(onSend).not.toHaveBeenCalled()
    expect(streams[0]?.track.stop).toHaveBeenCalled()
    expect(part('stopped')?.textContent).toBe('Recording stopped')
    expect(screen.getByRole('status').textContent).toBe('Recording stopped')
    expect(screen.queryByRole('img', { name: 'Recording' })).toBeNull()
    expect(part('time')?.textContent).toBe('0:03')
    fireEvent.click(button('Stop and send'))
    await advance()
    expect(onSend.mock.calls[0]?.[0].duration).toBeCloseTo(3, 1)
  })

  it('audio-recorder/limit: a limit that is longer than each timer does not stop the recording', async () => {
    setup({ mode: 'toggle', maxDuration: Number.POSITIVE_INFINITY })
    await startToggle()
    await advance(8000)
    expect(part('stopped')).toBeNull()
    expect(streams[0]?.track.stop).not.toHaveBeenCalled()
  })

  it('audio-recorder/limit: when the microphone goes off during a hold, a release sends the recording', async () => {
    const { onSend } = setup({ mode: 'hold' })
    await press()
    await advance(2000)
    FakeRecorder.all[0]?.stop()
    await advance(3000)
    expect(part('stopped')?.textContent).toBe('Recording stopped')
    await letGo()
    expect(onSend.mock.calls[0]?.[0].duration).toBeCloseTo(2, 1)
  })

  it.each([
    ['NotAllowedError', 'denied', /blocked.*settings/],
    ['NotFoundError', 'no-microphone', /Connect a microphone/],
    ['NotReadableError', 'failed', /Try again/],
  ])('audio-recorder/error: %s gives the text for %s, and the microphone stays', async (name, reason, text) => {
    ask.mockRejectedValueOnce(new DOMException('', name))
    const { onError, onStart } = setup({ mode: 'toggle' })
    await startToggle()
    expect(onError).toHaveBeenCalledWith(reason)
    expect(onStart).not.toHaveBeenCalled()
    expect(part('message')?.textContent).toMatch(text)
    expect(screen.getByRole('status').textContent).toMatch(text)
    // A new press clears the text and tries again.
    await startToggle()
    expect(part('message')).toBeNull()
    expect(root().dataset.state).toBe('recording')
  })

  it('audio-recorder/error: a browser with no recorder, and a recording with no data', async () => {
    const { onError, onSend } = setup({ mode: 'toggle', messages: { error: (reason) => `Problem: ${reason}` } })
    await startToggle()
    await advance(1000)
    if (FakeRecorder.all[0]) FakeRecorder.all[0].data = new Blob([])
    fireEvent.click(button('Stop and send'))
    await advance()
    expect(part('message')?.textContent).toBe('Problem: failed')
    vi.stubGlobal('MediaRecorder', undefined)
    await startToggle()
    expect(part('message')?.textContent).toBe('Problem: not-supported')
    expect(onError.mock.calls).toEqual([['failed'], ['not-supported']])
    expect(onSend).not.toHaveBeenCalled()
    expect([reasonOf(new DOMException('', 'SecurityError')), reasonOf(new Error('x')), reasonOf(null)]).toEqual(['denied', 'failed', 'failed'])
  })

  it('audio-recorder/error: with a message field, the text is above the row, and the field and the microphone stay', async () => {
    ask.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
    setup({ mode: 'toggle', field: <input aria-label="Message" defaultValue="Hello, my draft" /> })
    const parts = () => [...root().children].map((el) => el.getAttribute('data-part') ?? (el.contains(mic()) ? 'microphone' : null))
    expect([parts(), root().dataset.wide]).toEqual([['field', 'microphone', 'announcer'], ''])
    await startToggle()
    expect(parts()).toEqual(['message', 'field', 'microphone', 'announcer'])
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Message' }).value).toBe('Hello, my draft')
    // The text has its own line and its own fill. The field has no problem, thus the row has no fill.
    expect([part('message')?.className.includes('basis-full'), part('message')?.className.includes('bg-[color:var(--recorder-fill)]')]).toEqual([true, true])
    // audio-recorder/forced-colors: an edge shows the text, because its fill goes away.
    expect(part('message')?.className).toContain(EDGE)
    expect(root().className).toContain('data-[state=error]:[--recorder-row:transparent]')
  })

  it('audio-recorder/hold: a message field goes away during a recording, keeps its content, and gives its focus to the microphone', async () => {
    setup({ mode: 'hold', field: <input aria-label="Message" /> })
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Message' })
    fireEvent.change(field, { target: { value: 'Hello' } })
    act(() => field.focus())
    await press()
    expect([root().dataset.state, screen.queryByRole('textbox'), document.activeElement]).toEqual(['recording', null, mic()])
    await advance(1000)
    await letGo()
    expect([root().dataset.state, screen.getByRole<HTMLInputElement>('textbox').value]).toEqual(['idle', 'Hello'])
  })

  it('audio-recorder/hold: the app can remove the message field at the start, and the microphone gets the focus', async () => {
    const App = () => {
      const [recording, setRecording] = useState(false)
      return <AudioRecorder mode="hold" onSend={() => {}} onStart={() => setRecording(true)} field={recording ? null : <input aria-label="Message" />} />
    }
    render(<App />)
    act(() => screen.getByRole('textbox').focus())
    await press()
    expect([root().dataset.state, document.activeElement]).toEqual(['recording', mic()])
  })

  it('audio-recorder/keyboard: a key that repeats in the message field writes text, and on the microphone it does nothing', () => {
    // React gives the keys of a popup to the recorder too, although the popup is not in the row.
    const field = (
      <>
        <textarea aria-label="Message" />
        {createPortal(<textarea aria-label="Popup" />, document.body)}
      </>
    )
    setup({ mode: 'toggle', field })
    const repeated = (el: HTMLElement) => fireEvent.keyDown(el, { key: 'Enter', repeat: true })
    // The result is false when the recorder stops the key.
    expect([...screen.getAllByRole('textbox').map(repeated), repeated(mic())]).toEqual([true, true, false])
  })

  it('audio-recorder/keyboard: an Escape for the input method of the message field does not cancel', async () => {
    // The browser asks for the microphone, and the user writes.
    ask.mockReturnValueOnce(new Promise(() => {}))
    const { onCancel } = setup({ mode: 'toggle', field: <input aria-label="Message" /> })
    await startToggle()
    const escape = (fields: object) => {
      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape', ...fields })
      return root().dataset.state
    }
    // Safari gives the key code 229 in place of isComposing.
    expect([escape({ isComposing: true }), escape({ keyCode: 229 }), escape({}), onCancel.mock.calls.length]).toEqual(['asking', 'asking', 'idle', 0])
  })

  it('audio-recorder/role: a field that is empty is no part of the row, and a translation that is missing keeps the English text', () => {
    setup({ mode: 'toggle', field: false, messages: { record: undefined } })
    expect([part('field'), root().dataset.wide, mic() !== null]).toEqual([null, undefined, true])
  })

  it('audio-recorder/playback: the item that plays stops when the recording starts, not at a failure', async () => {
    const media = { paused: false, pause: vi.fn() }
    takePlayback(media as unknown as HTMLMediaElement)
    setup({ mode: 'toggle' })
    ask.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
    await startToggle()
    expect(media.pause).not.toHaveBeenCalled()
    await startToggle()
    expect(media.pause).toHaveBeenCalledTimes(1)
  })

  it('audio-recorder/time: the length of the recording, with no live region', async () => {
    setup({ mode: 'toggle' })
    await startToggle()
    const time = screen.getByRole('timer')
    expect(time.textContent).toBe('0:00')
    await advance(7300)
    expect(time.textContent).toBe('0:07')
    expect(time.closest('[aria-live], [role="status"]')).toBeNull()
    expect(timeText).toContain('tabular-nums')
  })

  it('audio-recorder/density: the microphone of the hold form is 52 px', () => {
    setup({ mode: 'hold' })
    expect(contract.geometry['microphone.size']).toEqual({ value: 52, unit: 'px' })
    expect(mic().className).toContain('size-(--mono-audio-recorder-microphone-size)')
  })

  it('audio-recorder/motion: the text follows the finger 1 : 1, and reduced motion removes the press scale', async () => {
    setup({ mode: 'hold' })
    await press(300)
    slide(252)
    expect(root().style.getPropertyValue('--recorder-slide')).toBe('-48px')
    expect(root().style.getPropertyValue('--recorder-slide-part')).toBe('0.5')
    slide(340)
    expect(root().style.getPropertyValue('--recorder-slide')).toBe('0px')
    expect(slideText).toContain('translate-x-[var(--recorder-slide,0px)]')
    expect(microphoneClass).toContain('motion-reduce:[--mic-press:1]')
    expect(microphoneClass).toContain('[[data-motion=reduced]_&]:[--mic-press:1]')
  })

  it('audio-recorder/moment: press, threshold, send, and error, with no haptic and no sound', async () => {
    const feedback = watchFeedback()
    const { events, moments } = setup({ mode: 'hold' })
    await press(300)
    await advance(1000)
    slide(100)
    slide(300)
    await letGo()
    expect(moments()).toEqual(['press', 'threshold on', 'threshold off', 'send'])
    expect(events.every((e) => e.source === 'audio-recorder')).toBe(true)
    ask.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
    await press(300)
    expect(moments().slice(4)).toEqual(['press', 'error'])
    feedback.expectNone()
  })
})
