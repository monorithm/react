// The feedback of the moments: one moment starts its haptic and its sound in the same call.
import type { MomentEvent } from '../moments'
import { createHapticPlayer } from './haptics'
import { createSoundPlayer } from './sound'
import { feedback as table } from './table'
import type { SoundLevel } from './types'

export interface FeedbackOptions {
  haptics: boolean
  sound: SoundLevel
  recording: boolean
}

export interface Feedback {
  emit: (event: MomentEvent) => void
  set: (options: FeedbackOptions) => void
  /** Starts the output. Returns the function that stops it. */
  connect: () => () => void
}

export function createFeedback(options: FeedbackOptions): Feedback {
  const haptics = createHapticPlayer(table)
  const sound = createSoundPlayer(table)
  const set = ({ haptics: on, sound: level, recording }: FeedbackOptions): void => {
    // The microphone records the noise of the motor, and the camera shakes.
    haptics.setEnabled(on && !recording)
    sound.setLevel(level)
  }
  set(options)
  return {
    emit({ moment, variant }) {
      const entry = table.moments[moment]
      if (moment === 'ring' && variant === 'off') {
        haptics.stopRing()
        sound.stopRing()
        return
      }
      const pattern = entry.haptic && typeof entry.haptic === 'object' ? entry.haptic[variant === 'off' ? 'off' : 'on'] : entry.haptic
      if (pattern) haptics.play(pattern)
      if (entry.sound) sound.play(entry.sound)
    },
    set,
    connect() {
      const disconnect = sound.connect()
      return () => {
        haptics.stop()
        disconnect()
      }
    },
  }
}
