// The texts of the Video player, in English. The app gives a translation in the prop messages.
export interface VideoPlayerMessages {
  play: string
  pause: string
  replay: string
  /** The name of the control that stops the sound. */
  mute: string
  /** The name of the control that starts the sound again. */
  unmute: string
  captions: string
  /** The control that shows the video in a small window above the other windows. */
  float: string
  full: string
  exitFull: string
  /** The name of the timeline. */
  seek: string
  /** The value of the timeline for assistive technology. The default gives "0:14 of 0:45" (video-player/timeline). */
  seekValue: (time: string, length: string) => string
  loading: string
  /** The problem (video-player/failed). */
  failed: string
  retry: string
}

export const ENGLISH: VideoPlayerMessages = {
  play: 'Play video',
  pause: 'Pause video',
  replay: 'Replay',
  mute: 'Turn off sound',
  unmute: 'Turn on sound',
  captions: 'Captions',
  float: 'Picture in picture',
  full: 'Full screen',
  exitFull: 'Exit full screen',
  seek: 'Seek',
  seekValue: (time, length) => `${time} of ${length}`,
  loading: 'Loading',
  failed: 'Cannot play this video',
  retry: 'Try again',
}
