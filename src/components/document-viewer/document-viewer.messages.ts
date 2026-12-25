// The texts of the Document viewer, in English. The app gives a translation in the prop messages.
export interface DocumentViewerMessages {
  /** The name of a page (document-viewer/pages), and the text after a key goes to it. */
  page: (position: number, count: number) => string
  /** The visible counter. The default gives "1 / 3" in the digits of the locale. */
  counter: (position: string, count: string) => string
  /** The name of the area with the pages. */
  pages: string
  zoomIn: string
  zoomOut: string
  download: string
  share: string
  close: string
  loading: string
  /** The document cannot load. */
  failed: string
  /** One page cannot load. */
  pageFailed: string
  retry: string
}

export const ENGLISH: DocumentViewerMessages = {
  page: (position, count) => `Page ${position} of ${count}`,
  counter: (position, count) => `${position} / ${count}`,
  pages: 'Pages',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  download: 'Download',
  share: 'Share',
  close: 'Close',
  loading: 'Loading',
  failed: 'Cannot show the document',
  pageFailed: 'Cannot show the page',
  retry: 'Try again',
}
