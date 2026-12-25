// The texts of the Audio recorder, in English. The app gives a translation in the prop messages.
import type { AudioRecorderError } from './audio-recorder.media'

export interface AudioRecorderMessages {
  /** The name of the microphone (audio-recorder/role). */
  record: string
  /** The activity while the browser asks for the microphone. */
  waiting: string
  /** The text of the dot for assistive technology. */
  recording: string
  /** The text at the maximum length, or when the microphone went off. */
  stopped: string
  /** How to record. It shows after a short hold (audio-recorder/short). */
  hint: string
  slide: string
  /** The text after the slide got to the point where a release cancels. */
  release: string
  cancel: string
  send: string
  /** The problem and the next step for each cause (audio-recorder/error). */
  error: (reason: AudioRecorderError) => string
}

const ERRORS: Record<AudioRecorderError, string> = {
  denied: 'The microphone is blocked. Allow it in the settings of the browser, then try again.',
  'no-microphone': 'There is no microphone. Connect a microphone, then try again.',
  'not-supported': 'This browser cannot record audio. Use a different browser.',
  failed: 'Cannot record the audio. Try again.',
}

export const ENGLISH: AudioRecorderMessages = {
  record: 'Record audio',
  waiting: 'Waiting for the microphone',
  recording: 'Recording',
  stopped: 'Recording stopped',
  hint: 'Hold to record. Release to send.',
  slide: 'Slide to cancel',
  release: 'Release to cancel',
  cancel: 'Cancel',
  send: 'Stop and send',
  error: (reason) => ERRORS[reason],
}
