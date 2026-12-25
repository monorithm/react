// The sound engine: it makes the audio buffers of the sounds and plays them. The sound player loads this file after the
// first act of the user, and only when the sound is on.
import { soundSpecs } from './sounds'
import { renderSound } from './synth'
import type { SoundId } from './types'

/** The highest sample rate of a buffer. The browser resamples for an output with a higher rate. */
const MAX_RATE = 48_000
/** The longest time of one slice of the work, in ms. */
const SLICE_MS = 8

export interface Playing {
  /** A linear ramp to silence, then the end. */
  fade: (ms: number) => void
  /** The end with no ramp. */
  cut: () => void
}

export interface PlayOptions {
  /** The time from now to the first sample, in ms. */
  delayMs?: number
  /** A loop plays for this time, then it fades. */
  loop?: { limitMs: number; fadeMs: number }
  onEnd: () => void
}

export interface SoundEngine {
  /** Makes the buffers, one after the other. A buffer that exists stays. */
  prepare: (ids: readonly SoundId[]) => void
  /** Starts a sound, or gives null when its buffer is not ready. */
  play: (id: SoundId, options: PlayOptions) => Playing | null
  /** Stops the work. */
  dispose: () => void
}

export function createSoundEngine(context: AudioContext): SoundEngine {
  const buffers = new Map<SoundId, AudioBuffer>()
  let queue: SoundId[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let work: { id: SoundId; steps: ReturnType<typeof renderSound> } | null = null
  const rate = Math.min(context.sampleRate, MAX_RATE)

  // One slice of the work, then the page gets the main thread back.
  const run = (): void => {
    timer = undefined
    const start = performance.now()
    while (performance.now() - start < SLICE_MS) {
      if (!work) {
        const id = queue.shift()
        if (!id) return
        work = { id, steps: renderSound(soundSpecs.sounds[id], soundSpecs.voice, rate) }
      }
      const step = work.steps.next()
      if (step.done) {
        const [left, right] = step.value
        const buffer = context.createBuffer(2, left.length, rate)
        buffer.copyToChannel(left, 0)
        buffer.copyToChannel(right, 1)
        buffers.set(work.id, buffer)
        work = null
      }
    }
    timer = setTimeout(run)
  }

  return {
    prepare(ids) {
      queue = ids.filter((id) => !buffers.has(id) && work?.id !== id)
      if (timer === undefined && (work || queue.length)) timer = setTimeout(run)
    },
    play(id, { delayMs = 0, loop, onEnd }) {
      const buffer = buffers.get(id)
      if (!buffer) return null
      const source = context.createBufferSource()
      const gain = context.createGain()
      const at = context.currentTime + delayMs / 1000
      source.buffer = buffer
      source.connect(gain).connect(context.destination)
      source.onended = () => {
        source.disconnect()
        gain.disconnect()
        onEnd()
      }
      const ramp = (from: number, ms: number): void => {
        gain.gain.cancelScheduledValues(0)
        gain.gain.setValueAtTime(1, from)
        gain.gain.linearRampToValueAtTime(0, from + ms / 1000)
        source.stop(from + ms / 1000)
      }
      source.start(at)
      if (loop) {
        source.loop = true
        ramp(at + loop.limitMs / 1000, loop.fadeMs)
      }
      return { fade: (ms) => ramp(context.currentTime, ms), cut: () => source.stop() }
    },
    dispose() {
      clearTimeout(timer)
      timer = undefined
      queue = []
      work = null
    },
  }
}
