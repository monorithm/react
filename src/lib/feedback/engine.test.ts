// The tests of the sound engine with a simulated AudioContext: the buffers, the slices of the work, the fade, and the loop.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeAudioContext } from '@monorithm/react/test/fake-audio'
import { createSoundEngine, type SoundEngine } from './engine'

let context: FakeAudioContext
let engine: SoundEngine
const onEnd = vi.fn()

beforeEach(() => {
  context = new FakeAudioContext()
  engine = createSoundEngine(context as unknown as AudioContext)
})
afterEach(() => {
  engine.dispose()
  onEnd.mockClear()
})

const ready = (count: number) => vi.waitFor(() => expect(context.createBuffer).toHaveBeenCalledTimes(count), { timeout: 5000, interval: 5 })

describe('the sound engine', () => {
  it('a sound with no buffer does not play, and prepare does not block the page', async () => {
    engine.prepare(['select', 'toggle'])
    expect(context.createBuffer).not.toHaveBeenCalled()
    expect(engine.play('select', { onEnd })).toBeNull()
    await ready(2)
    expect(engine.play('select', { onEnd })).not.toBeNull()
    expect(context.sources).toHaveLength(1)
  })

  it('prepare does not make a buffer again', async () => {
    engine.prepare(['select'])
    engine.prepare(['select', 'toggle'])
    await ready(2)
    engine.prepare(['select', 'toggle'])
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(context.createBuffer).toHaveBeenCalledTimes(2)
  })

  it('the rate of a buffer is the rate of the output, and 48,000 Hz at most', async () => {
    context.sampleRate = 192_000
    engine.dispose()
    engine = createSoundEngine(context as unknown as AudioContext)
    engine.prepare(['select'])
    await ready(1)
    expect(context.createBuffer).toHaveBeenCalledWith(2, 41_760, 48_000)
  })

  it('a fade is a linear ramp from the current time, and the source stops at its end', async () => {
    engine.prepare(['select'])
    await ready(1)
    engine.play('select', { onEnd })?.fade(40)
    const [source] = context.sources
    const [gain] = context.gains
    expect(source?.start).toHaveBeenCalledWith(1)
    expect(gain?.gain.setValueAtTime).toHaveBeenCalledWith(1, 1)
    expect(gain?.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 1.04)
    expect(source?.stop).toHaveBeenCalledWith(1.04)
    source?.onended?.()
    expect(onEnd).toHaveBeenCalledTimes(1)
    expect(source?.disconnect).toHaveBeenCalled()
  })

  it('a loop starts after the delay and fades at its limit', async () => {
    engine.prepare(['select'])
    await ready(1)
    engine.play('select', { delayMs: 100, loop: { limitMs: 30_000, fadeMs: 40 }, onEnd })
    const [source] = context.sources
    expect(source?.loop).toBe(true)
    expect(source?.start).toHaveBeenCalledWith(1.1)
    expect(source?.stop).toHaveBeenCalledWith(expect.closeTo(31.14, 6))
  })

  it('dispose stops the work', async () => {
    engine.prepare(['select', 'toggle'])
    engine.dispose()
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(context.createBuffer).not.toHaveBeenCalled()
  })
})
