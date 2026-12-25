// The tests of the policy of the sounds: the level, the start of the audio, the priority, and the rule "never late". The
// engine is simulated: it says which buffers are ready.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeAudioContext } from '@monorithm/react/test/fake-audio'
import type { PlayOptions } from './engine'
import { createSoundPlayer, type SoundPlayer } from './sound'
import { feedback } from './table'
import type { SoundId } from './types'

const { engine, createSoundEngine } = vi.hoisted(() => {
  const engine = { prepare: vi.fn(), play: vi.fn(), dispose: vi.fn() }
  return { engine, createSoundEngine: vi.fn(() => engine) }
})
vi.mock('./engine', () => ({ createSoundEngine }))

interface Played {
  id: SoundId
  options: PlayOptions
  fade: ReturnType<typeof vi.fn>
  cut: ReturnType<typeof vi.fn>
}
let played: Played[] = []
let isReady = true
let isActive = false
let time = 0
let used = new Set<SoundId>()
let player: SoundPlayer
let disconnect = () => {}

const act = (type = 'pointerup') => {
  isActive = true
  window.dispatchEvent(new Event(type))
  isActive = false
}
const loaded = () => vi.waitFor(() => expect(createSoundEngine).toHaveBeenCalled())
/** A player with the sound on and the audio in operation. */
const running = async (level: 'alerts' | 'all' = 'all') => {
  player.setLevel(level)
  disconnect = player.connect()
  act()
  await loaded()
}
const ids = () => played.map((p) => p.id)

beforeEach(() => {
  played = []
  isReady = true
  isActive = false
  time = 0
  used = new Set()
  FakeAudioContext.made = []
  vi.stubGlobal('AudioContext', FakeAudioContext)
  Object.defineProperty(navigator, 'userActivation', { configurable: true, get: () => ({ isActive, hasBeenActive: isActive }) })
  engine.play.mockImplementation((id: SoundId, options: PlayOptions) => {
    if (!isReady) return null
    const entry = { id, options, fade: vi.fn(), cut: vi.fn() }
    played.push(entry)
    return entry
  })
  player = createSoundPlayer(feedback, used, () => time)
})
afterEach(() => {
  disconnect()
  disconnect = () => {}
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  Reflect.deleteProperty(navigator, 'userActivation')
})

describe('the start of the sound', () => {
  it('the default is off: an act of the user makes no audio context and loads no engine', async () => {
    disconnect = player.connect()
    act()
    player.play('success')
    await Promise.resolve()
    expect(FakeAudioContext.made).toHaveLength(0)
    expect(createSoundEngine).not.toHaveBeenCalled()
  })

  it('with the sound on, the audio starts in the act of the user, and not before it', async () => {
    player.setLevel('alerts')
    disconnect = player.connect()
    window.dispatchEvent(new Event('pointerdown'))
    expect(FakeAudioContext.made).toHaveLength(0)
    act()
    expect(FakeAudioContext.made).toHaveLength(1)
    expect(FakeAudioContext.made[0]?.resume).toHaveBeenCalledTimes(1)
    expect(FakeAudioContext.made[0]?.options).toEqual({ latencyHint: 'interactive' })
    act('keydown')
    await loaded()
    expect(FakeAudioContext.made).toHaveLength(1)
    expect(createSoundEngine).toHaveBeenCalledTimes(1)
  })

  it('a control that sets the sound on is the act that starts the audio', async () => {
    disconnect = player.connect()
    isActive = true
    player.setLevel('alerts')
    isActive = false
    expect(FakeAudioContext.made).toHaveLength(1)
    await loaded()
  })

  it('a moment before the engine is ready is dropped, and it does not play later', async () => {
    player.setLevel('alerts')
    disconnect = player.connect()
    act()
    player.play('success')
    await loaded()
    isReady = false
    player.play('error')
    isReady = true
    expect(ids()).toEqual([])
    player.play('success')
    expect(ids()).toEqual(['success'])
  })

  it('a browser with no Web Audio has no sound and gives no error', () => {
    vi.stubGlobal('AudioContext', undefined)
    player.setLevel('all')
    disconnect = player.connect()
    expect(() => act()).not.toThrow()
    expect(() => player.play('success')).not.toThrow()
  })
})

describe('the policy of the sounds', () => {
  it('the level alerts has no ticks', async () => {
    await running('alerts')
    for (const id of ['toggle', 'select', 'success'] as const) player.play(id)
    expect(ids()).toEqual(['success'])
  })

  it('the engine makes the answers to an act first, then the ring, then the others from short to long', async () => {
    await running('alerts')
    expect(engine.prepare.mock.lastCall?.[0]).toEqual(['success', 'error', 'ring', 'send', 'warning', 'notify', 'signature'])
    player.setLevel('all')
    expect(engine.prepare.mock.lastCall?.[0]).toEqual(['success', 'error', 'ring', 'select', 'toggle', 'send', 'warning', 'notify', 'signature'])
  })

  it('a lower priority is dropped in the time of the notes, and it plays in the tail', async () => {
    await running()
    player.play('error')
    time = feedback.sounds.sounds.error.dryMs - 1
    player.play('success')
    expect(ids()).toEqual(['error'])
    time += 1
    player.play('success')
    expect(ids()).toEqual(['error', 'success'])
    expect(played[0]?.fade).toHaveBeenCalledWith(40)
  })

  it('an equal or a higher priority fades the current sound', async () => {
    await running()
    player.play('toggle')
    player.play('select')
    player.play('success')
    expect(ids()).toEqual(['toggle', 'select', 'success'])
    expect(played.map((p) => p.fade.mock.calls.length)).toEqual([1, 1, 0])
  })

  it('the same sound does not play again in its gap', async () => {
    await running()
    player.play('notify')
    time = 1999
    player.play('notify')
    expect(ids()).toEqual(['notify'])
    time = 2000
    player.play('notify')
    expect(ids()).toEqual(['notify', 'notify'])
  })

  it('the ring loops from 100 ms to its limit, holds its priority, and does not start again while it rings', async () => {
    await running()
    player.play('ring')
    expect(played[0]?.options).toMatchObject({ delayMs: 100, loop: { limitMs: 30_000, fadeMs: 40 } })
    time = 20_000
    player.play('ring')
    player.play('error')
    expect(ids()).toEqual(['ring'])
    player.stopRing()
    expect(played[0]?.fade).toHaveBeenCalledWith(40)
    player.play('error')
    expect(ids()).toEqual(['ring', 'error'])
    player.stopRing()
    expect(played[1]?.fade).not.toHaveBeenCalled()
  })

  it('the signature has one chance, also when a rule drops it', async () => {
    player.play('signature')
    await running()
    player.play('signature')
    expect(ids()).toEqual([])
    expect([...used]).toEqual(['signature'])
  })

  it('when the system stops the audio, the sound ends, and the next act starts the audio again', async () => {
    await running()
    const [context] = FakeAudioContext.made
    player.play('ring')
    context?.setState('suspended')
    expect(played[0]?.cut).toHaveBeenCalledTimes(1)
    player.play('error')
    expect(ids()).toEqual(['ring'])
    act()
    expect(context?.state).toBe('running')
    player.play('error')
    expect(ids()).toEqual(['ring', 'error'])
  })

  it('off fades the sound and closes the audio, and on needs a new act', async () => {
    await running()
    const [context] = FakeAudioContext.made
    player.play('success')
    player.setLevel('off')
    expect(played[0]?.fade).toHaveBeenCalledWith(40)
    expect(engine.dispose).toHaveBeenCalled()
    expect(context?.close).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(context?.close).toHaveBeenCalledTimes(1))
    player.setLevel('alerts')
    player.play('error')
    expect(ids()).toEqual(['success'])
    act()
    expect(FakeAudioContext.made).toHaveLength(2)
  })

  it('the function of connect closes the audio and removes the listeners', async () => {
    await running()
    disconnect()
    await vi.waitFor(() => expect(FakeAudioContext.made[0]?.close).toHaveBeenCalledTimes(1))
    act()
    expect(FakeAudioContext.made).toHaveLength(1)
  })
})
