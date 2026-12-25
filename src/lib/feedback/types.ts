// The types of the feedback table and of the parameters of the sounds. The emitter writes the values (table.ts, sounds.ts).
import type { Moment } from '../moments'

export type HapticId = 'tick' | 'toggle-on' | 'toggle-off' | 'lift' | 'arm' | 'disarm' | 'success' | 'warning' | 'error' | 'ring'
export type SoundId = 'success' | 'warning' | 'error' | 'notify' | 'send' | 'toggle' | 'select' | 'ring' | 'signature'

/** off: no sound (the default on the web). alerts: the results and the calls. all: also the ticks of the controls. */
export type SoundLevel = 'off' | 'alerts' | 'all'

export interface HapticRule {
  priority: number
  /** The same pattern does not play again in this time. */
  gapMs: number
  /** The times in ms, on and off in turn, or null: the web has no output for this pattern. */
  web: number[] | null
}

export interface SoundRule {
  /** The lowest level that plays the sound. */
  level: Exclude<SoundLevel, 'off'>
  priority: number
  gapMs: number
  /** The sound plays one time in each session. */
  once: boolean
  loop: boolean
  /** The time of the notes. A sound holds its priority only in this time. */
  dryMs: number
}

export interface FeedbackTable {
  moments: Record<Moment, { haptic: HapticId | { on: HapticId; off: HapticId } | null; sound: SoundId | null }>
  ring: { cycleMs: number; accentsMs: number[]; leadMs: number; limitMs: number }
  haptics: { minGapMs: number; patterns: Record<HapticId, HapticRule> }
  sounds: { fadeMs: number; sounds: Record<SoundId, SoundRule> }
}

export interface Voice {
  a4: number
  /** The ratio to the pitch, and the level. */
  partials: number[][]
  partialDamping: number
  unisonCents: number
  unisonVoices: number
  tiltHz: number
  bloom: number
  attackMs: number
  releaseMs: number
  fadeOutMs: number
  lowCutHz: number
}

export interface Room {
  rt60Ms: number
  preDelayMs: number
  wetDb: number
  width: number
  hfRatio: number
}

export interface Note {
  t: number
  pitch: string
  d: number
  pan?: number
  gainDb?: number
  decayMs?: number
  attackMs?: number
}

export interface SoundSpec {
  notes: Note[]
  decayMs: number
  gainDb: number
  attackMs?: number
  releaseMs?: number
  /** The reverb after the last note. A sound with a cycle has no tail. */
  tailMs?: number
  cycleMs?: number
  room: Room
}

export interface SoundSpecs {
  voice: Voice
  sounds: Record<SoundId, SoundSpec>
}
