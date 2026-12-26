// The moment of an error: a field emits error one time, in the frame in which its error shows.
import { useEffect, useEffectEvent, useRef } from 'react'
import type { Moment } from '../lib/moments'

/**
 * Emits the moment error when the error of a field shows. An error that is there at the first render emits nothing, and a
 * different text of the same error emits nothing. After the error goes away, the next error emits again.
 *
 * - emit: the function of useMoment.
 * - shows: the field shows an error now. A disabled field shows its cause and no error, thus give false for it.
 */
export const useErrorMoment = (emit: (moment: Moment) => void, shows: boolean): void => useMessageMoment(emit, shows ? 'error' : null)

/** The same for a field that also has warnings: it emits error or warning when a message of this type shows. */
export function useMessageMoment(emit: (moment: Moment) => void, shown: 'error' | 'warning' | null): void {
  const before = useRef(shown)
  const onMessage = useEffectEvent((moment: Moment) => emit(moment))
  useEffect(() => {
    if (shown && shown !== before.current) onMessage(shown)
    before.current = shown
  }, [shown])
}
