// A simulated AudioContext for the tests: it keeps the calls and makes no sound.
import { type Mock, vi } from 'vitest'

// The types have names, because the build of the package makes declarations for each file of tsconfig.json.
type Spy = Mock<(...args: unknown[]) => unknown>

export interface FakeGain {
  gain: { cancelScheduledValues: Spy; setValueAtTime: Spy; linearRampToValueAtTime: Spy }
  connect: Spy
  disconnect: Spy
}

export interface FakeSource {
  buffer: unknown
  loop: boolean
  onended: (() => void) | null
  connect: Spy
  disconnect: Spy
  start: Spy
  stop: Spy
}

const makeGain = (): FakeGain => ({
  gain: { cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
  connect: vi.fn((node) => node),
  disconnect: vi.fn(),
})

const makeSource = (): FakeSource => ({
  buffer: null,
  loop: false,
  onended: null,
  connect: vi.fn((node) => node),
  disconnect: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
})

export class FakeAudioContext {
  static made: FakeAudioContext[] = []
  state: AudioContextState = 'suspended'
  currentTime = 1
  destination = {}
  onstatechange: (() => void) | null = null
  sources: FakeSource[] = []
  gains: FakeGain[] = []
  sampleRate = 8000
  constructor(readonly options?: AudioContextOptions) {
    FakeAudioContext.made.push(this)
  }
  setState(state: AudioContextState): void {
    this.state = state
    this.onstatechange?.()
  }
  resume: Mock<() => Promise<void>> = vi.fn(async () => this.setState('running'))
  close: Mock<() => Promise<void>> = vi.fn(async () => this.setState('closed'))
  createBuffer: Mock<(channels: number, length: number, sampleRate: number) => object> = vi.fn((channels: number, length: number, sampleRate: number) => ({ channels, length, sampleRate, copyToChannel: vi.fn() }))
  createGain(): FakeGain {
    const gain = makeGain()
    this.gains.push(gain)
    return gain
  }
  createBufferSource(): FakeSource {
    const source = makeSource()
    this.sources.push(source)
    return source
  }
}
