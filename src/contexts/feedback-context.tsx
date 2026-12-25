// The provider of the feedback: it changes the moments of the components inside it into web vibration and sound, with the
// policy of the language. It uses MomentProvider, thus a component does not know which feedback the app has.
import { type ReactNode, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createFeedback } from '../lib/feedback/feedback'
import type { SoundLevel } from '../lib/feedback/types'
import type { MomentEvent, MomentHandler } from '../lib/moments'
import { MomentContext, MomentProvider } from './moment-context'

export interface FeedbackProviderProps {
  /** False stops all haptics. The default is true. The option can only remove output: the browser and the system decide first. */
  haptics?: boolean
  /**
   * The sounds: "off" (the default), "alerts" (the results, the messages, and the calls), or "all" (also the ticks of the
   * controls). The sound starts only after the user acts on the page. A sound that cannot play immediately is dropped.
   */
  sound?: SoundLevel
  /** True while the app records with the camera or the microphone: there is no haptic. */
  recording?: boolean
  /** Gets each moment, after its feedback starts. */
  onMoment?: MomentHandler
  children: ReactNode
}

const useIsomorphicLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

/**
 * Gives haptics and sound to the moments of the components inside it. Use one, at the root of the app. The moments go on
 * to onMoment, and to a MomentProvider around it. The app can emit "ring" and "launch" with useMoment, and "ring" with
 * the variant "off" stops the ring.
 */
export function FeedbackProvider({ haptics = true, sound = 'off', recording = false, onMoment, children }: FeedbackProviderProps) {
  const outer = useContext(MomentContext)
  const [feedback] = useState(() => createFeedback({ haptics, sound, recording }))

  // The handler stays the same, thus a new onMoment does not render each component that emits a moment.
  const next = useRef({ onMoment, outer })
  useIsomorphicLayoutEffect(() => {
    next.current = { onMoment, outer }
  }, [onMoment, outer])
  const handler = useCallback(
    (event: MomentEvent) => {
      feedback.emit(event)
      next.current.onMoment?.(event)
      next.current.outer?.(event)
    },
    [feedback],
  )

  useIsomorphicLayoutEffect(() => feedback.set({ haptics, sound, recording }), [feedback, haptics, sound, recording])
  useIsomorphicLayoutEffect(() => feedback.connect(), [feedback])

  return <MomentProvider onMoment={handler}>{children}</MomentProvider>
}
