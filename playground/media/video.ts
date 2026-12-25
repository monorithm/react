// The sample video of the playground. The code makes the file in the browser with the video encoder of the browser, thus
// the repository has no media file and the page needs no network. The picture is a sky with a sun that moves from the
// start side to the end side, thus a person and a test can see the time.
import { useEffect, useState } from 'react'

export interface ClipOptions {
  /** The length, in seconds. */
  seconds?: number
  width?: number
  height?: number
  hue?: number
}

/** The frames for each second. A low number makes the file quickly. */
const RATE = 10

type Bytes = Uint8Array<ArrayBuffer>

const join = (parts: Bytes[]): Bytes => {
  const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const p of parts) {
    all.set(p, at)
    at += p.length
  }
  return all
}
/** A whole number in its shortest form, or in the given number of bytes. Safari plays a film only with the short form. */
const number = (value: number, length = 1): Bytes => {
  const bytes: number[] = []
  for (let rest = value; rest > 0 || bytes.length < length; rest = Math.floor(rest / 256)) bytes.unshift(rest % 256)
  return new Uint8Array(bytes)
}
const decimal = (value: number): Bytes => {
  const bytes = new Uint8Array(8)
  new DataView(bytes.buffer).setFloat64(0, value)
  return bytes
}
const text = (value: string): Bytes => new Uint8Array([...value].map((c) => c.charCodeAt(0)))

/** An element of a WebM file: its id, its length, and its content. The first bit in the length tells its number of bytes. */
const element = (id: number, ...content: Bytes[]): Bytes => {
  const body = join(content)
  let count = 1
  while (body.length >= 2 ** (7 * count) - 1) count += 1
  const size = number(body.length, count)
  size[0] = (size[0] ?? 0) | (256 >> count)
  return join([number(id), size, body])
}

interface Frame {
  /** The time, in ms. */
  time: number
  key: boolean
  data: Bytes
}

/** Puts the frames in a WebM file, with its length and an index. Thus the browser can go to each second. */
function webm(frames: Frame[], width: number, height: number, duration: number): Bytes {
  const header = element(
    0x1a45dfa3,
    element(0x4286, number(1)),
    element(0x42f7, number(1)),
    element(0x42f2, number(4)),
    element(0x42f3, number(8)),
    element(0x4282, text('webm')),
    element(0x4287, number(4)),
    element(0x4285, number(2)),
  )
  const info = element(0x1549a966, element(0x2ad7b1, number(1_000_000)), element(0x4489, decimal(duration)), element(0x4d80, text('sample')), element(0x5741, text('sample')))
  const video = element(0xe0, element(0xb0, number(width)), element(0xba, number(height)))
  const track = element(0xae, element(0xd7, number(1)), element(0x73c5, number(1)), element(0x9c, number(0)), element(0x86, text('V_VP8')), element(0x83, number(1)), video)
  const tracks = element(0x1654ae6b, track)
  // A cluster starts at each key frame.
  const groups: Frame[][] = []
  for (const frame of frames) {
    if (frame.key || !groups.length) groups.push([])
    groups.at(-1)?.push(frame)
  }
  const clusters = groups.map((group) => {
    const start = group[0]?.time ?? 0
    const blocks = group.map(({ time, key, data }) => element(0xa3, new Uint8Array([0x81, (time - start) >> 8, (time - start) & 255, key ? 0x80 : 0]), data))
    return { start, bytes: element(0x1f43b675, element(0xe7, number(start)), ...blocks) }
  })
  const index = (from: number): Bytes => {
    let at = from
    const points = clusters.map(({ start, bytes }) => {
      const point = element(0xbb, element(0xb3, number(start)), element(0xb7, element(0xf7, number(1)), element(0xf1, number(at, 8))))
      at += bytes.length
      return point
    })
    return element(0x1c53bb6b, ...points)
  }
  // Each position in the index has 8 bytes, thus the length of the index does not change with them.
  const before = info.length + tracks.length
  const cues = index(before + index(0).length)
  return join([header, element(0x18538067, info, tracks, cues, ...clusters.map((c) => c.bytes))])
}

/** A color as one number of 32 bits: the memory has the sequence red, green, blue, opacity. */
function color(hue: number, light: number): number {
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12
    return Math.round(255 * (light - 0.5 * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return ((255 << 24) | (channel(4) << 16) | (channel(8) << 8) | channel(0)) >>> 0
}

/** The sky and the ground, with no sun. */
function scene(width: number, height: number, hue: number): Uint32Array<ArrayBuffer> {
  const pixels = new Uint32Array(width * height)
  for (let y = 0; y < height; y++) {
    const sky = color(hue + (y / height) * 40, 0.35 + (y / height) * 0.35)
    const ground = color(hue, 0.2)
    for (let x = 0; x < width; x++) pixels[y * width + x] = y > height * (0.76 + 0.1 * Math.sin((x / width) * 5 + 1)) ? ground : sky
  }
  return pixels
}

/** Makes the file. The result is a local address, or undefined when this page has no video encoder. */
export async function clip({ seconds = 6, width = 480, height = 270, hue = 210 }: ClipOptions = {}): Promise<string | undefined> {
  if (typeof VideoEncoder === 'undefined') return undefined
  const frames: Frame[] = []
  const encoder = new VideoEncoder({
    output: (chunk) => {
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      frames.push({ time: Math.round(chunk.timestamp / 1000), key: chunk.type === 'key', data })
    },
    error: (error) => console.error(error),
  })
  encoder.configure({ codec: 'vp8', width, height, bitrate: 400_000, framerate: RATE })
  const background = scene(width, height, hue)
  const pixels = new Uint32Array(background.length)
  const [sun, radius] = [color(hue + 180, 0.88), Math.min(width, height) * 0.12]
  const count = seconds * RATE
  for (let i = 0; i < count; i++) {
    pixels.set(background)
    const [cx, cy] = [(i / count) * width, height * 0.35]
    for (let y = Math.floor(cy - radius); y < cy + radius; y++)
      for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(width, cx + radius); x++) if ((x - cx) ** 2 + (y - cy) ** 2 < radius ** 2) pixels[y * width + x] = sun
    const frame = new VideoFrame(pixels, { format: 'RGBA', codedWidth: width, codedHeight: height, timestamp: (i * 1_000_000) / RATE, duration: 1_000_000 / RATE })
    encoder.encode(frame, { keyFrame: i % RATE === 0 })
    frame.close()
  }
  await encoder.flush()
  encoder.close()
  return URL.createObjectURL(new Blob([webm(frames, width, height, seconds * 1000)], { type: 'video/webm' }))
}

/** The files of this visit. A page that hides a video and shows it again gets the same address, thus the video continues. */
const files = new Map<string, Promise<string | undefined>>()

/** The sample video for a page. The address comes a short time after the first render. */
export function useClip({ seconds, width, height, hue }: ClipOptions): string | undefined {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let current = true
    const id = JSON.stringify([seconds, width, height, hue])
    const file = files.get(id) ?? clip({ seconds, width, height, hue })
    files.set(id, file)
    void file.then((made) => {
      if (current) setSrc(made)
    })
    return () => {
      current = false
    }
  }, [seconds, width, height, hue])
  return src
}

/** Captions from lines of text: each line shows for the same time. */
export function captions(lines: string[], seconds: number): string {
  const stamp = (s: number) => `00:${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(3).padStart(6, '0')}`
  const step = seconds / lines.length
  return `data:text/vtt,${encodeURIComponent(`WEBVTT\n\n${lines.map((line, i) => `${stamp(i * step)} --> ${stamp((i + 1) * step)}\n${line}`).join('\n\n')}`)}`
}

/** An address that gives no video, for the failed state. */
export const NO_VIDEO = 'data:video/webm;base64,AAAA'
