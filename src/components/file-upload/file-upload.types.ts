// The types of the File upload (contract: ir/contracts/file-upload.json).

/** image and video have a picture. file is each other type, for example a PDF file. */
export type FileUploadKind = 'image' | 'video' | 'file'

/**
 * uploading: the app sends the file. processing: the server has the file and prepares it. ready: the file is complete.
 * failed: the upload did not complete. refused: the component refused the file before the upload.
 */
export type FileUploadState = 'uploading' | 'processing' | 'ready' | 'failed' | 'refused'

export interface FileUploadItem {
  /** A name of the item that no other item has. */
  id: string
  /** The file name with its extension. */
  name: string
  kind: FileUploadKind
  state: FileUploadState
  /** The size in bytes. */
  size?: number
  /** The length of a video in seconds. */
  seconds?: number
  /** The amount of the upload from 0 to 1. */
  progress?: number
  /**
   * The address of the picture. For a video, it can also be the address of the video. While the file is on this device, it is a
   * local address, which operates only while the component is on the page.
   */
  preview?: string
  /** The message of a refused file: the name, the problem, and the limit. */
  message?: string
  /** The short problem in the tile of a refused file, for example "Too large". */
  problem?: string
  /** The file on this device. A failed upload with no file cannot start again. */
  file?: File
  /** The value that the upload function gave, for example the id of the file on the server. */
  value?: unknown
}

/** The limits for one kind of file. */
export interface FileUploadLimits {
  image?: { bytes?: number }
  video?: { bytes?: number; seconds?: number }
  file?: { bytes?: number }
  /** The maximum number of files. */
  count?: number
}

/** The tools of one upload. */
export interface FileUploadControls {
  /** The user removed the file, or the component left the page: stop the upload. */
  signal: AbortSignal
  /**
   * Tells the amount from 0 to 1. At 1, the server has the file but did not confirm it: the tile shows Processing until
   * the promise ends (file-upload/progress).
   */
  onProgress: (fraction: number) => void
}

/** What the upload function can give at the end. */
export interface FileUploadResult {
  /** The address of the picture on the server. It replaces the local picture. */
  preview?: string
  /** A value for the app, for example the id of the file. */
  value?: unknown
}

/** The app sends the file. The promise ends when the file is ready. A rejection is a failed upload. */
export type FileUploadFunction = (file: File, controls: FileUploadControls) => Promise<FileUploadResult | void>
