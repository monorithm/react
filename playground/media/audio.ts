// The sample sound of the playground. The code makes each file, thus the repository has no media file and the page
// needs no network. A sample is a low tone with pauses, as in a sentence.

export interface Sound {
  src: string
  /** The length, in seconds. */
  duration: number
  /** The peaks of the sound, from 0 to 1, as the media processing gives them. */
  peaks: number[]
}

const RATE = 8000

/** The level of the tone at a time, from 0 to 1. */
const level = (seconds: number, seed: number): number => Math.min(1, Math.abs(Math.sin(seconds * 2.1 + seed) * 0.6 + Math.sin(seconds * 0.7 + seed * 2) * 0.4))

/** A sound file (WAV, 8 kHz, 8 bit) with its length and its peaks. */
export function sound(seconds: number, seed = 1): Sound {
  const samples = seconds * RATE
  const bytes = new Uint8Array(44 + samples)
  const view = new DataView(bytes.buffer)
  const text = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i)
  }
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, RATE, true)
  view.setUint16(32, 1, true)
  view.setUint16(34, 8, true)
  text(36, 'data')
  view.setUint32(40, samples, true)
  for (let i = 0; i < samples; i++) bytes[44 + i] = 128 + Math.round(Math.sin((i / RATE) * 2 * Math.PI * 180) * 40 * level(i / RATE, seed))
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return {
    src: `data:audio/wav;base64,${btoa(binary)}`,
    duration: seconds,
    peaks: Array.from({ length: 72 }, (_, i) => level(((i + 0.5) / 72) * seconds, seed)),
  }
}

/** An address that gives no sound, for the failed state. */
export const NO_SOUND = 'data:audio/wav;base64,AAAA'

/** An address that never gives data, for the loading state. Only a browser has it: call it in an effect. */
export const pendingSound = (): string | undefined => (typeof MediaSource === 'undefined' ? undefined : URL.createObjectURL(new MediaSource()))
