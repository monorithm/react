// The texts of the Document row, in English. The app gives a translation in the prop messages.
export interface DocumentRowMessages {
  /** The names of the actions, with the file name: "Download report.pdf" (document-row/action-name). */
  viewName: (name: string) => string
  downloadName: (name: string) => string
  cancelName: (name: string) => string
  retryName: (name: string) => string
  removeName: (name: string) => string
  /** The visible text of the action. */
  remove: string
  /** The name of the bar: "Uploading report.pdf". */
  uploadingName: (name: string) => string
  /** The amount: "40% \u00b7 96 of 240 KB" (document-row/uploading). */
  amount: (percent: string, uploaded: string, size: string) => string
  examining: string
  /** The problem of a failed upload, when the app gives no error. */
  failed: string
}

export const ENGLISH: DocumentRowMessages = {
  viewName: (name) => `View ${name}`,
  downloadName: (name) => `Download ${name}`,
  cancelName: (name) => `Cancel the upload of ${name}`,
  retryName: (name) => `Try again: ${name}`,
  removeName: (name) => `Remove ${name}`,
  remove: 'Remove',
  uploadingName: (name) => `Uploading ${name}`,
  amount: (percent, uploaded, size) => `${percent} \u00b7 ${uploaded} of ${size}`,
  examining: 'Examining the file',
  failed: 'The upload did not complete.',
}
