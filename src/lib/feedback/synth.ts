// The synthesis of the sounds: it calculates the samples of a sound from its parameters. The sound engine loads this file
// only when the sound is on. There are no random values: the same parameters and the same rate give the same samples.
//
// renderSound is a generator. It stops at short intervals, thus the engine can give the main thread back to the page.
import type { Note, Room, SoundSpec, Voice } from './types'

/** Left and right. */
export type Samples = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]

type Work<T> = Generator<void, T, void>

// Exp, cos, and sin from +, -, *, /, and Math.round only. The functions of Math are different in the last bit between two
// engines, and the samples must be the same on all of them.
const LN2 = 0.6931471805599453
const LN10 = 2.302585092994046
const TAU = 6.283185307179586

function exp(x: number): number {
  const k = Math.round(x / LN2)
  const r = x - k * LN2
  let term = 1
  let sum = 1
  let p = 1
  for (let i = 1; i < 20; i++) {
    term *= r / i
    sum += term
  }
  for (let i = 0; i < Math.abs(k); i++) p *= k < 0 ? 0.5 : 2
  return sum * p
}

function cos(x: number): number {
  const t = x - TAU * Math.round(x / TAU)
  const t2 = t * t
  let term = 1
  let sum = 1
  for (let k = 1; k < 15; k++) {
    term *= -t2 / ((2 * k - 1) * (2 * k))
    sum += term
  }
  return sum
}

const sin = (x: number): number => cos(x - TAU / 4)
const pow2 = (y: number): number => exp(y * LN2)
const pow10 = (y: number): number => exp(y * LN10)

const SEMITONES: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }

/** The frequency of a pitch name, for example "C#4". */
export function noteHz(name: string, a4: number): number {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name)
  if (!m) throw new Error(`Bad pitch: ${name}`)
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0
  return a4 * pow2((SEMITONES[m[1]!]! + accidental + (Number(m[3]) - 4) * 12) / 12)
}

const dryEndMs = (notes: Note[]): number => notes.reduce((end, n) => Math.max(end, n.t + n.d), 0)

/** The length of a sound: one cycle for a loop, else the notes and the tail. */
export const soundLengthMs = (sound: SoundSpec): number => sound.cycleMs ?? dryEndMs(sound.notes) + (sound.tailMs ?? 0)

// The notes with no reverb. Each note is a sum of harmonic partials, and each partial has three oscillators with a small
// difference in frequency. A higher partial starts later and decays first. The start phase of an oscillator is a function
// of its frequency only: the crest factor stays low, and the equal partials of a chord add.
function* renderDry(sound: SoundSpec, voice: Voice, rate: number, n: number): Work<[Float64Array, Float64Array]> {
  const left = new Float64Array(n)
  const right = new Float64Array(n)
  const soundAttack = ((sound.attackMs ?? voice.attackMs) * rate) / 1000
  const release = ((sound.releaseMs ?? voice.releaseMs) * rate) / 1000
  const cents = voice.unisonCents
  const detune = !cents ? [1] : voice.unisonVoices === 3 ? [pow2(-cents / 1200), 1, pow2(cents / 1200)] : [pow2(-cents / 2400), pow2(cents / 2400)]
  for (const note of sound.notes) {
    const attack = note.attackMs != null ? (note.attackMs * rate) / 1000 : soundAttack
    const f0 = noteHz(note.pitch, voice.a4)
    const start = Math.round((note.t * rate) / 1000)
    const length = Math.min(Math.round((note.d * rate) / 1000), n - start)
    const tau = ((note.decayMs ?? sound.decayMs) * rate) / 1000
    const amplitude = pow10((note.gainDb ?? 0) / 20) / detune.length
    // An equal-power pan has no phase difference between left and right, thus the mono sum keeps the full sound.
    const angle = (((note.pan ?? 0) + 1) * Math.PI) / 4
    const panLeft = cos(angle)
    const panRight = sin(angle)
    for (const [ratio = 1, partialLevel = 0] of voice.partials) {
      if (f0 * ratio * detune.at(-1)! > 0.45 * rate) continue
      const f = f0 * ratio
      const tilt = voice.tiltHz ? 1 / Math.sqrt(1 + (f / voice.tiltHz) * (f / voice.tiltHz)) : 1
      const level = partialLevel * amplitude * tilt
      const partialAttack = attack * (1 + (voice.bloom * (ratio - 1)) / (voice.partials.length - 1))
      const decay = exp(-(1 + voice.partialDamping * (ratio - 1)) / tau)
      for (const d of detune) {
        const w = (2 * Math.PI * f0 * ratio * d) / rate
        const q = (f0 * ratio) / 55
        const phase = (Math.PI * q * q) / 64
        const c = cos(w)
        const s = sin(w)
        let x = cos(phase)
        let y = sin(phase)
        let envelope = 1
        for (let i = 0; i < length; i++) {
          let e = envelope
          if (i < partialAttack) e *= 0.5 - 0.5 * cos((Math.PI * i) / partialAttack)
          if (i > length - release) e *= 0.5 - 0.5 * cos((Math.PI * (length - i)) / release)
          const v = level * e * y
          left[start + i]! += v * panLeft
          right[start + i]! += v * panRight
          const next = x * c - y * s
          y = x * s + y * c
          x = next
          envelope *= decay
        }
        yield
      }
    }
  }
  return [left, right]
}

// The reverb: a feedback delay network with 8 delay lines, a Hadamard matrix, and one low-pass filter in each line, thus
// the high partials decay first. Two allpass filters diffuse the input. The output is the mid of the tail.
const LINES_MS = [23.3, 28.9, 33.7, 38.1, 42.7, 47.9, 53.1, 59.3]
const LINES_IN = [1, -1, 1, -1, -1, 1, -1, 1]
const LINES_OUT = [1, 1, 1, 1, -1, -1, -1, -1]
const DIFFUSION_MS = [4.7, 1.6]
const DIFFUSION_GAIN = 0.6
const SIDE_MS = [7.1, 11.3, 17.9]
/** The number of samples between two stops. */
const BLOCK = 4096

function* renderNetwork(input: Float64Array, n: number, room: Room, rate: number): Work<Float64Array> {
  const count = LINES_MS.length
  const decay = (room.rt60Ms * rate) / 1000
  const sizes = LINES_MS.map((ms) => Math.round((ms * rate) / 1000))
  const gains = sizes.map((m) => pow10((-3 * m) / decay))
  const damping = sizes.map((m) => (Math.LN10 / 4) * ((-3 * m) / decay) * (1 - 1 / (room.hfRatio * room.hfRatio)))
  const lines = sizes.map((m) => new Float64Array(m))
  const positions = sizes.map(() => 0)
  const filters = new Float64Array(count)
  const diffusion = DIFFUSION_MS.map((ms) => new Float64Array(Math.round((ms * rate) / 1000)))
  const diffusionPositions = diffusion.map(() => 0)
  const out = new Float64Array(n)
  const h = new Float64Array(count)
  const norm = 1 / Math.sqrt(count)
  for (let t = 0; t < n; t++) {
    let x = input[t]!
    for (let a = 0; a < diffusion.length; a++) {
      const line = diffusion[a]!
      const p = diffusionPositions[a]!
      const d = line[p]!
      const v = x + DIFFUSION_GAIN * d
      x = -DIFFUSION_GAIN * v + d
      line[p] = v
      diffusionPositions[a] = (p + 1) % line.length
    }
    let sum = 0
    for (let i = 0; i < count; i++) {
      const o = lines[i]![positions[i]!]!
      filters[i] = gains[i]! * (1 - damping[i]!) * o + damping[i]! * filters[i]!
      h[i] = filters[i]!
      sum += LINES_OUT[i]! * o
    }
    for (let size = 1; size < count; size *= 2) {
      for (let j = 0; j < count; j += 2 * size) {
        for (let k = j; k < j + size; k++) {
          const a = h[k]!
          const b = h[k + size]!
          h[k] = a + b
          h[k + size] = a - b
        }
      }
    }
    for (let i = 0; i < count; i++) {
      lines[i]![positions[i]!] = x * LINES_IN[i]! * norm + h[i]! * norm
      positions[i] = (positions[i]! + 1) % sizes[i]!
    }
    out[t] = sum * norm
    if (t % BLOCK === BLOCK - 1) yield
  }
  return out
}

/** Three allpass filters in series: the same energy at each frequency, and a different phase. */
function* allpass(input: Float64Array, rate: number): Work<Float64Array> {
  const y = Float64Array.from(input)
  for (const ms of SIDE_MS) {
    const line = new Float64Array(Math.round((ms * rate) / 1000))
    let p = 0
    for (let i = 0; i < y.length; i++) {
      const d = line[p]!
      const v = y[i]! + 0.5 * d
      y[i] = -0.5 * v + d
      line[p] = v
      p = (p + 1) % line.length
      if (i % (8 * BLOCK) === 0) yield
    }
  }
  return y
}

// The side of the tail is the mid through the allpass filters. Left is mid + side, and right is mid - side, thus the mono
// sum keeps all of the mid. The gain divides by the energy of the impulse response: wetDb is relative to the notes.
function* renderReverb(left: Float64Array, right: Float64Array, n: number, room: Room, rate: number): Work<[Float64Array, Float64Array]> {
  const pre = Math.round((room.preDelayMs * rate) / 1000)
  const input = new Float64Array(n)
  for (let i = pre; i < n; i++) input[i] = (left[i - pre]! + right[i - pre]!) / 2
  const mid = yield* renderNetwork(input, n, room, rate)
  const side = yield* allpass(mid, rate)
  const impulse = new Float64Array(Math.round((room.rt60Ms * rate) / 1000))
  impulse[0] = 1
  const response = yield* renderNetwork(impulse, impulse.length, room, rate)
  let energy = 0
  for (let i = 0; i < response.length; i++) energy += response[i]! * response[i]!
  const gain = pow10(room.wetDb / 20) / Math.sqrt(energy)
  yield
  const outLeft = new Float64Array(n)
  const outRight = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    outLeft[i] = gain * (mid[i]! + room.width * side[i]!)
    outRight[i] = gain * (mid[i]! - room.width * side[i]!)
  }
  return [outLeft, outRight]
}

/** A Butterworth high-pass of the fourth order. It removes the part that no speaker plays. */
function* highpass(x: Float64Array, cutoff: number, rate: number): Work<void> {
  const w = (2 * Math.PI * cutoff) / rate
  const cw = cos(w)
  for (const q of [0.5411961, 1.306563]) {
    const alpha = sin(w) / (2 * q)
    const a0 = 1 + alpha
    const b0 = (1 + cw) / 2 / a0
    const b1 = -(1 + cw) / a0
    const a1 = (-2 * cw) / a0
    const a2 = (1 - alpha) / a0
    let x1 = 0
    let x2 = 0
    let y1 = 0
    let y2 = 0
    for (let i = 0; i < x.length; i++) {
      const y = b0 * x[i]! + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2
      x2 = x1
      x1 = x[i]!
      y2 = y1
      y1 = y
      x[i] = y
      if (i % (8 * BLOCK) === 0) yield
    }
  }
}

/** The samples of one sound. The end of a loop goes on into its start: the tail of the last cycle is in the first one. */
export function* renderSound(sound: SoundSpec, voice: Voice, rate: number): Work<Samples> {
  const n = Math.round((soundLengthMs(sound) * rate) / 1000)
  const total = sound.cycleMs ? 3 * n : n
  const [dryLeft, dryRight] = yield* renderDry(sound, voice, rate, total)
  const [wetLeft, wetRight] = yield* renderReverb(dryLeft, dryRight, total, sound.room, rate)
  const gain = pow10(sound.gainDb / 20)
  const fade = sound.cycleMs ? 0 : Math.round((voice.fadeOutMs * rate) / 1000)
  function* finish(dry: Float64Array, wet: Float64Array): Work<Float32Array<ArrayBuffer>> {
    for (let i = 0; i < total; i++) dry[i]! += wet[i]!
    yield* highpass(dry, voice.lowCutHz, rate)
    const folded = new Float64Array(n)
    for (let i = 0; i < total; i++) folded[i % n]! += dry[i]!
    yield
    const out = new Float32Array(n)
    for (let i = 0; i < n; i++) out[i] = folded[i]! * gain * (i >= n - fade ? 0.5 - 0.5 * cos((Math.PI * (n - 1 - i)) / fade) : 1)
    return out
  }
  const left = yield* finish(dryLeft, wetLeft)
  yield
  return [left, yield* finish(dryRight, wetRight)]
}
