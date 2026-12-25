// The texts of the Feed video, in English. The app gives a translation in the prop messages.
export interface FeedVideoMessages {
  /** The name of the picture as a control. */
  play: string
  pause: string
  soundOn: string
  soundOff: string
  /** The label of a post that does not start because of the data saver (feed-video/quiet). */
  saver: string
  /** The name of the group of actions. */
  actions: string
  /** The name of the information of the post, when it is long and scrolls. */
  information: string
  loading: string
  failed: string
  retry: string
}

export const ENGLISH: FeedVideoMessages = {
  play: 'Play video',
  pause: 'Pause video',
  soundOn: 'Turn on sound',
  soundOff: 'Turn off sound',
  saver: 'Data saver',
  actions: 'Actions',
  information: 'Information',
  loading: 'Loading',
  failed: 'Cannot play this video',
  retry: 'Try again',
}
