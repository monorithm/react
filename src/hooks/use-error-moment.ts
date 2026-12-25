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
export function useErrorMoment(emit: (moment: Moment) => void, shows: boolean): void {
  const before = useRef(shows)
  const onError = useEffectEvent(() => emit('error'))
  useEffect(() => {
    if (shows && !before.current) onError()
    before.current = shows
  }, [shows])
}
