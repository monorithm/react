// The tests of FeedbackProvider: a moment of a component starts the haptic, and it goes on to the handlers of the app.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useEffect } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeAudioContext } from '@monorithm/react/test/fake-audio'
import { useMoment } from '../hooks/use-moment'
import { feedback } from '../lib/feedback/table'
import { FeedbackProvider } from './feedback-context'
import { MomentProvider } from './moment-context'

const vibrate = vi.fn(() => true)
const renders = vi.fn()

function Save({ moment = 'success', variant }: { moment?: 'success' | 'error' | 'ring' | 'toggle'; variant?: string }) {
  const emit = useMoment('test')
  renders()
  return (
    <button type="button" onClick={() => emit(moment, variant)}>
      {variant ?? moment}
    </button>
  )
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  FakeAudioContext.made = []
  vi.stubGlobal('AudioContext', FakeAudioContext)
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  Reflect.deleteProperty(navigator, 'vibrate')
})

describe('FeedbackProvider', () => {
  it('the table has an entry for each moment, and each entry uses a pattern and a sound that exist', () => {
    expect(Object.keys(feedback.moments)).toHaveLength(15)
    for (const { haptic, sound } of Object.values(feedback.moments)) {
      const patterns = haptic === null ? [] : typeof haptic === 'string' ? [haptic] : [haptic.on, haptic.off]
      for (const id of patterns) expect(feedback.haptics.patterns).toHaveProperty(id)
      if (sound) expect(feedback.sounds.sounds).toHaveProperty(sound)
    }
  })

  it('by default, a result has a haptic, and there is no audio', () => {
    render(<Save />, { wrapper: FeedbackProvider })
    fireEvent.pointerDown(document.body)
    press('success')
    expect(vibrate.mock.calls).toEqual([[[20, 100, 30]]])
    expect(FakeAudioContext.made).toHaveLength(0)
  })

  it('haptics false, and recording true, stop the haptics', () => {
    const { rerender } = render(<FeedbackProvider haptics={false} children={<Save />} />)
    press('success')
    rerender(<FeedbackProvider recording children={<Save />} />)
    press('success')
    expect(vibrate).not.toHaveBeenCalled()
    rerender(<FeedbackProvider children={<Save />} />)
    press('success')
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('the moment goes to onMoment and to the provider around it, one time each, after the haptic', () => {
    const order: string[] = []
    vibrate.mockImplementationOnce(() => order.push('haptic') > 0)
    const event = { moment: 'success', variant: undefined, source: 'test' }
    const inner = vi.fn(() => void order.push('inner'))
    const outer = vi.fn(() => void order.push('outer'))
    render(
      <MomentProvider onMoment={outer}>
        <FeedbackProvider onMoment={inner}>
          <Save />
        </FeedbackProvider>
      </MomentProvider>,
    )
    press('success')
    expect(order).toEqual(['haptic', 'inner', 'outer'])
    expect(inner.mock.calls).toEqual([[event]])
    expect(outer.mock.calls).toEqual([[event]])
  })

  it('a new onMoment does not render the components again, and the newest one gets the moment', () => {
    const first = vi.fn()
    const second = vi.fn()
    const child = <Save />
    const { rerender } = render(<FeedbackProvider onMoment={first} children={child} />)
    rerender(<FeedbackProvider onMoment={second} children={child} />)
    press('success')
    expect(renders).toHaveBeenCalledTimes(1)
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1])
  })

  it('ring with the variant off stops the ring', () => {
    vi.useFakeTimers()
    render(
      <FeedbackProvider>
        <Save moment="ring" />
        <Save moment="ring" variant="off" />
      </FeedbackProvider>,
    )
    press('ring')
    vi.advanceTimersByTime(100)
    expect(vibrate).toHaveBeenCalledTimes(1)
    press('off')
    expect(vibrate).toHaveBeenLastCalledWith(0)
  })

  it('the ring stops when the provider goes away', () => {
    vi.useFakeTimers()
    const { unmount } = render(<Save moment="ring" />, { wrapper: FeedbackProvider })
    press('ring')
    vi.advanceTimersByTime(500)
    unmount()
    expect(vibrate).toHaveBeenLastCalledWith(0)
  })

  it('in StrictMode, the sound makes one audio context, and it closes when the provider goes away', async () => {
    const { unmount } = render(
      <StrictMode>
        <FeedbackProvider sound="alerts" children={<Save />} />
      </StrictMode>,
    )
    fireEvent.pointerDown(document.body)
    fireEvent.pointerUp(document.body)
    expect(FakeAudioContext.made).toHaveLength(1)
    await act(async () => {})
    unmount()
    await vi.waitFor(() => expect(FakeAudioContext.made[0]?.close).toHaveBeenCalledTimes(1))
  })

  it('a moment in the first effect of a component gives no error', () => {
    const onMoment = vi.fn()
    function Launch() {
      const emit = useMoment('test')
      useEffect(() => emit('launch'), [emit])
      return null
    }
    render(<FeedbackProvider sound="all" onMoment={onMoment} children={<Launch />} />)
    expect(onMoment).toHaveBeenCalledTimes(1)
  })

  it('renders on a server', () => {
    expect(renderToString(<FeedbackProvider sound="all" children={<Save />} />)).toContain('success')
  })
})
