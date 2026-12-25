// The check of a file before its upload (contract: ir/contracts/file-upload.json, file-upload/refuse): the type, the
// size, and the length of a video. The file picker applies the types, but a drop and a paste do not.
import type { FileUploadKind, FileUploadLimits } from './file-upload.types'

/** The default limits of the language. */
export const DEFAULT_LIMITS: FileUploadLimits = {
  image: { bytes: 15_000_000 },
  video: { bytes: 100_000_000, seconds: 60 },
}

export type Problem =
  | { reason: 'type' }
  | { reason: 'size'; size: number; limit: number }
  | { reason: 'time'; seconds: number; limit: number }

const extension = (name: string): string => /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? ''

/** The types by the extension, because some systems give a file with no type. */
const TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif',
  mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', webm: 'video/webm',
  pdf: 'application/pdf',
}

type NameAndType = { name: string; type: string }

const typeOf = (file: NameAndType): string => file.type.toLowerCase() || (TYPES[extension(file.name)] ?? '')
const kindOfType = (type: string): FileUploadKind => (type.startsWith('image/') ? 'image' : type.startsWith('video/') ? 'video' : 'file')

export const kindOf = (file: NameAndType): FileUploadKind => kindOfType(typeOf(file))

const entries = (accept: string): string[] => {
  const types = accept.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
  // These two permit each type.
  return types.some((t) => t === '*/*' || t === '*') ? [] : types
}

/** The kinds of files that the list of types has. An empty list has all of them. */
export function kindsOf(accept: string): Set<FileUploadKind> {
  const types = entries(accept)
  if (!types.length) return new Set(['image', 'video', 'file'])
  return new Set(types.map((t) => (t.startsWith('.') ? kindOf({ name: `x${t}`, type: '' }) : kindOfType(t))))
}

/** True when the list of types has the file. The list has the form of the file picker: "image/*,video/mp4,.pdf". */
export function accepts(accept: string, file: NameAndType): boolean {
  const types = entries(accept)
  const type = typeOf(file)
  return !types.length || types.some((t) => (t.startsWith('.') ? file.name.toLowerCase().endsWith(t) : t.endsWith('/*') ? type.startsWith(t.slice(0, -1)) : type === t))
}

/** The problem that the name, the type, and the size show immediately. */
export function checkFile(file: File, accept: string, limits: FileUploadLimits): Problem | null {
  if (!accepts(accept, file)) return { reason: 'type' }
  const limit = limits[kindOf(file)]?.bytes
  return limit !== undefined && file.size > limit ? { reason: 'size', size: file.size, limit } : null
}

/** The time that a video has to give its length, in ms. After it, the upload starts, and the server does the check. */
const PATIENCE = 4000

/** The length of a video in seconds. undefined when this browser cannot read the video. */
export function videoSeconds(address: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    const end = (seconds?: number) => {
      clearTimeout(timer)
      video.onloadedmetadata = video.onerror = null
      video.removeAttribute('src')
      resolve(seconds)
    }
    const timer = setTimeout(end, PATIENCE)
    video.preload = 'metadata'
    video.muted = true
    video.onloadedmetadata = () => end(Number.isFinite(video.duration) ? video.duration : undefined)
    video.onerror = () => end()
    video.src = address
  })
}

/** The problem of a video that is too long. A part of a second more than the limit is permitted. */
export function checkSeconds(seconds: number | undefined, limits: FileUploadLimits): Problem | null {
  const limit = limits.video?.seconds
  return seconds !== undefined && limit !== undefined && Math.floor(seconds) > limit ? { reason: 'time', seconds: Math.floor(seconds), limit } : null
}
