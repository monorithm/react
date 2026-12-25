// The texts of the Audio player, in English. The app gives a translation in the prop messages.
export interface AudioPlayerMessages {
  play: string
  pause: string
  loading: string
  /** The name of the control that loads the item again. */
  retry: string
  /** The problem and the next step. */
  failed: string
  /** The name of the waveform as a control. */
  seek: string
  /** The value of the waveform for assistive technology: "0:14 of 0:42" (audio-player/seek). */
  seekValue: (time: string, length: string) => string
  /** The name of the speed control. The speed has its sign, for example "1.5\u00d7" (audio-player/speed). */
  speed: (speed: string) => string
}

export const ENGLISH: AudioPlayerMessages = {
  play: 'Play audio',
  pause: 'Pause audio',
  loading: 'Loading',
  retry: 'Try again',
  failed: 'Cannot play the audio. Try again.',
  seek: 'Seek',
  seekValue: (time, length) => `${time} of ${length}`,
  speed: (speed) => `Playback speed ${speed}`,
}
