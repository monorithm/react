// The microphone and the recorder of the browser: the file type, the cause of a failure, and the end of the microphone.

/** Why a recording cannot start, or why it failed (audio-recorder/error). */
export type AudioRecorderError = 'denied' | 'no-microphone' | 'not-supported' | 'failed'

/** The file types, with the best one first. Each system plays MP4. A browser that cannot make it uses WebM or Ogg. */
const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus']

/** False in a browser with no recorder, and on a page with no secure address. */
export const canRecord = (): boolean => typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'

/** The first type that the browser can make. With none, the browser selects its own type. */
export const recordingType = (): string | undefined => TYPES.find((type) => MediaRecorder.isTypeSupported(type))

const REASONS: Record<string, AudioRecorderError> = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'no-microphone',
  OverconstrainedError: 'no-microphone',
  NotSupportedError: 'not-supported',
}

export const reasonOf = (error: unknown): AudioRecorderError => REASONS[(error as { name?: string } | null)?.name ?? ''] ?? 'failed'

/** audio-recorder/microphone-off: the sign of the microphone in the browser also goes off. */
export function microphoneOff(stream: MediaStream | undefined): void {
  for (const track of stream?.getTracks() ?? []) track.stop()
}
