// The texts of the Gallery, in English. The app gives a translation in the prop messages.
export interface GalleryMessages {
  /** The text of a photo that has no text of its own (gallery/role). */
  alt: (title: string, position: number, count: number) => string
  /** The name of a thumbnail, and the position that assistive technology hears after a photo with its own text. */
  photo: (position: number, count: number) => string
  /** The visible counter. The default gives "2 / 6" in the digits of the locale. */
  counter: (position: string, count: string) => string
  previous: string
  next: string
  expand: string
  close: string
  zoomIn: string
  zoomOut: string
  loading: string
  failed: string
  retry: string
}

export const ENGLISH: GalleryMessages = {
  alt: (title, position, count) => `${title}, photo ${position} of ${count}`,
  photo: (position, count) => `Photo ${position} of ${count}`,
  counter: (position, count) => `${position} / ${count}`,
  previous: 'Previous photo',
  next: 'Next photo',
  expand: 'Open the full-screen viewer',
  close: 'Close the full-screen viewer',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  loading: 'Loading',
  failed: 'Cannot show the image',
  retry: 'Try again',
}
