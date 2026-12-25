// The texts of the File upload, in English. The app gives a translation in the prop messages.
import { formatFileSize } from '../document-row/document-row.format'
import { kindsOf, type Problem } from './file-upload.check'
import type { FileUploadKind, FileUploadLimits } from './file-upload.types'

export interface FileUploadMessages {
  /** The title of the area for a pointer. */
  drop: string
  /** The title of the area for a touch screen, where no drop is possible. */
  add: string
  /** The limits, below the title of the area. An empty text does not show. */
  hint: string
  select: string
  /** Tells that a paste of an image is possible. An empty text does not show. */
  paste: string
  /** The text of the last tile. */
  addMore: string
  cover: string
  /** The states and the actions in a tile of 120 px: two short lines for a state, and 16 letters or less for an action. */
  processing: string
  failed: string
  retry: string
  remove: string
  /** The status while files are not complete (file-upload/progress). */
  pending: (count: number) => string
  /** The names of the actions, with the file name. */
  removeName: (name: string) => string
  cancelName: (name: string) => string
  retryName: (name: string) => string
  /** The name of the bar. */
  uploadingName: (name: string) => string
  /** The name of a file with its position (file-upload/role). */
  item: (name: string, position: number, count: number) => string
  /** How to move a file, for assistive technology. */
  moveHelp: string
  /** What assistive technology tells during a move (file-upload/announce). */
  picked: (name: string, position: number, count: number) => string
  moved: (name: string, position: number, count: number) => string
  put: (name: string, position: number, count: number) => string
  canceled: (name: string) => string
  ready: (name: string) => string
  notUploaded: (name: string) => string
  /** The short problem in the tile. */
  problem: (problem: Problem) => string
  /** The message: the name, the problem, and the limit (file-upload/refuse). */
  message: (name: string, problem: Problem, kind: FileUploadKind) => string
  /** More files than the limit: the files that the component did not add. */
  tooMany: (limit: number, extra: number) => string
}

/** The kinds and the types of the list, as text: "an image or a video", "PDF, JPG, or PNG". */
export function typesText(accept: string): string {
  const words = accept
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t === 'image/*' ? 'an image' : t === 'video/*' ? 'a video' : t === 'audio/*' ? 'an audio file' : t.replace(/^\.|^.*\//, '').toUpperCase()))
  return new Intl.ListFormat('en', { type: 'disjunction' }).format(words)
}

const KIND: Record<FileUploadKind, string> = { image: 'an image', video: 'a video', file: 'a file' }

/** The limits as text: "Images up to 15 MB. Videos up to 60 seconds and 100 MB." */
function limitsText(kinds: Set<FileUploadKind>, { image, video, file }: FileUploadLimits, locale?: Intl.LocalesArgument): string {
  const parts: string[] = []
  const size = (bytes: number) => formatFileSize(bytes, { locale })
  if (image?.bytes !== undefined && kinds.has('image')) parts.push(`Images up to ${size(image.bytes)}.`)
  if (video && kinds.has('video')) {
    const limits = [video.seconds === undefined ? '' : `${video.seconds} seconds`, video.bytes === undefined ? '' : size(video.bytes)].filter(Boolean)
    if (limits.length) parts.push(`Videos up to ${limits.join(' and ')}.`)
  }
  if (file?.bytes !== undefined && kinds.has('file')) parts.push(`Files up to ${size(file.bytes)}.`)
  return parts.join(' ')
}

export function englishMessages(accept: string, limits: FileUploadLimits, locale?: Intl.LocalesArgument): FileUploadMessages {
  const kinds = kindsOf(accept)
  const only = kinds.size === 1 ? [...kinds][0] : undefined
  const many = kinds.has('file') ? 'files' : only === 'image' ? 'photos' : only === 'video' ? 'videos' : 'photos and videos'
  return {
    drop: `Drag ${many} here`,
    add: `Add ${many}`,
    hint: limitsText(kinds, limits, locale),
    select: 'Select files',
    paste: kinds.has('image') ? 'You can also paste an image.' : '',
    addMore: only === 'image' ? 'Add photo' : only === 'video' ? 'Add video' : 'Add file',
    cover: 'Cover',
    processing: 'Processing',
    failed: 'Not uploaded',
    retry: 'Try again',
    remove: 'Remove',
    pending: (count) => (count === 1 ? 'Processing 1 file. You can continue when it is complete.' : `Processing ${count} files. You can continue when they are complete.`),
    removeName: (name) => `Remove ${name}`,
    cancelName: (name) => `Cancel the upload of ${name}`,
    retryName: (name) => `Try again: ${name}`,
    uploadingName: (name) => `Uploading ${name}`,
    item: (name, position, count) => `${name}, ${position} of ${count}`,
    moveHelp: 'To move the file, select it. Then use the arrow keys and select it again, or select the file in its new position. Press Escape to cancel.',
    picked: (name, position, count) => `${name} is selected. Position ${position} of ${count}. Select its new position.`,
    moved: (name, position, count) => `${name}, position ${position} of ${count}.`,
    put: (name, position, count) => `${name} is at position ${position} of ${count}.`,
    canceled: (name) => `${name} is back at its first position.`,
    ready: (name) => `${name} is ready.`,
    notUploaded: (name) => `${name} did not upload. Try again.`,
    problem: ({ reason }) => (reason === 'type' ? 'Wrong type' : reason === 'size' ? 'Too large' : 'Too long'),
    message: (name, problem, kind) => {
      if (problem.reason === 'type') return `${name} has a type that you cannot use. Use ${typesText(accept)}.`
      if (problem.reason === 'time') return `${name} is ${problem.seconds} seconds. The limit for ${KIND[kind]} is ${problem.limit} seconds.`
      return `${name} is ${formatFileSize(problem.size, { locale, up: true })}. The limit for ${KIND[kind]} is ${formatFileSize(problem.limit, { locale })}.`
    },
    tooMany: (limit, extra) => `The limit is ${limit} ${limit === 1 ? 'file' : 'files'}. ${extra === 1 ? '1 file was not added.' : `${extra} files were not added.`}`,
  }
}
