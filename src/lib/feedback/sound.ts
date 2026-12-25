// The sound player: the policy of the sounds. It is small, and it loads the sound engine only when the sound is on and the
// user acts on the page. A sound that a rule stops is dropped. It never plays late.
import type { Playing, SoundEngine } from './engine'
import type { FeedbackTable, SoundId, SoundLevel } from './types'

/** The acts that can start the audio. The browser accepts pointerdown from a mouse, and pointerup from a finger. */
const ACTS = ['pointerdown', 'pointerup', 'keydown'] as const

/**
 * The sounds that the engine makes first, in this sequence. The user acts on a control before a call comes in, thus the
 * answers to an act come before the ring. The ring comes before all the others: it takes the longest time to make, and a call
 * that comes in before its ring is ready has no sound until its end, because a sound never plays late.
 */
const FIRST: readonly SoundId[] = ['success', 'error', 'ring']
const placeOf = (id: SoundId): number => (FIRST.includes(id) ? FIRST.indexOf(id) : FIRST.length)

/** The sounds that played their one chance. A session is the life of the page, thus a new provider does not start it again. */
const usedInSession = new Set<SoundId>()

export interface SoundPlayer {
  play: (id: SoundId) => void
  setLevel: (level: SoundLevel) => void
  stopRing: () => void
  /** Waits for an act of the user while the sound is on. Returns the function that stops all and closes the audio. */
  connect: () => () => void
}

export function createSoundPlayer({ sounds: { fadeMs, sounds }, ring }: FeedbackTable, used: Set<SoundId> = usedInSession, now: () => number = () => performance.now()): SoundPlayer {
  let level: SoundLevel = 'off'
  let connected = false
  let context: AudioContext | null = null
  let engine: SoundEngine | null = null
  let loading = false
  let current: { id: SoundId; holdUntil: number; playing: Playing } | null = null
  const lastOf = new Map<SoundId, number>()

  const allowed = (id: SoundId): boolean => level === 'all' || (level === 'alerts' && sounds[id].level === 'alerts')
  // After the first ones, a short sound comes before a long one.
  const wanted = (): SoundId[] =>
    (Object.keys(sounds) as SoundId[]).filter(allowed).sort((a, b) => placeOf(a) - placeOf(b) || sounds[a].dryMs - sounds[b].dryMs)

  const load = async (target: AudioContext): Promise<void> => {
    loading = true
    try {
      const { createSoundEngine } = await import('./engine')
      if (context !== target) return
      engine = createSoundEngine(target)
      engine.prepare(wanted())
    } catch {
      // The file did not load. The next act of the user tries again, and the moments before it have no sound.
    } finally {
      if (context === target) loading = false
    }
  }

  // The browser starts the audio only in an act of the user. Thus the context starts here, and not after the import.
  const start = (): void => {
    if (navigator.userActivation?.isActive === false || typeof AudioContext === 'undefined') return
    if (!context) {
      const made = new AudioContext({ latencyHint: 'interactive' })
      context = made
      // The system stopped the audio, for example for a call. The rest of the sound must not play later.
      made.onstatechange = () => {
        if (made.state !== 'running' && context === made) cut()
      }
    }
    if (context.state !== 'running') context.resume().catch(() => {})
    if (!engine && !loading) void load(context)
  }

  const cut = (): void => {
    current?.playing.cut()
    current = null
  }

  const fade = (): void => {
    current?.playing.fade(fadeMs)
    current = null
  }

  const close = (): void => {
    fade()
    engine?.dispose()
    engine = null
    loading = false
    const closing = context
    context = null
    // The ramp must end before the context closes.
    if (closing) setTimeout(() => void closing.close().catch(() => {}), fadeMs * 2)
  }

  const listen = (on: boolean): void => {
    for (const act of ACTS) {
      if (on) window.addEventListener(act, start, { capture: true, passive: true })
      else window.removeEventListener(act, start, { capture: true })
    }
  }

  // The state of the listeners and of the audio for the level and the connection.
  const update = (): void => {
    const on = connected && level !== 'off'
    listen(on)
    if (!on) return close()
    engine?.prepare(wanted())
    if (current && !allowed(current.id)) fade()
    // The user set the sound on with an act that is not complete, thus the audio can start now.
    if (navigator.userActivation?.isActive) start()
  }

  return {
    play(id) {
      const { priority, gapMs, once, loop, dryMs } = sounds[id]
      // The first moment uses the chance, also when a rule below drops the sound.
      if (once) {
        if (used.has(id)) return
        used.add(id)
      }
      if (!connected || !allowed(id) || !engine || context?.state !== 'running') return
      const t = now()
      if (current && t < current.holdUntil && (priority < sounds[current.id].priority || (loop && current.id === id))) return
      if (t - (lastOf.get(id) ?? -Infinity) < gapMs) return
      const playing = engine.play(id, {
        delayMs: loop ? ring.leadMs : 0,
        loop: loop ? { limitMs: ring.limitMs, fadeMs } : undefined,
        onEnd: () => {
          if (current?.playing === playing) current = null
        },
      })
      if (!playing) return
      fade()
      lastOf.set(id, t)
      current = { id, holdUntil: t + (loop ? ring.leadMs + ring.limitMs : dryMs), playing }
    },
    setLevel(value) {
      if (value === level) return
      level = value
      if (connected) update()
    },
    stopRing() {
      if (current && sounds[current.id].loop) fade()
    },
    connect() {
      connected = true
      update()
      return () => {
        connected = false
        update()
      }
    },
  }
}
