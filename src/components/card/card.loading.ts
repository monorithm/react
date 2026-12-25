// The time limit of the loading state of the Card (card/loading). It is the limit of the skeleton (progress/shimmer-stop).
import { useEffect, useState } from 'react'
import { SHIMMER_LIMIT } from '../progress/progress.motion'

/** True when a load is longer than the shimmer limit. The next load starts the limit again. */
export function useLoadingLimit(loading: boolean): boolean {
  const [expired, setExpired] = useState(false)
  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => setExpired(true), SHIMMER_LIMIT)
    // The end of the load, or the card goes away.
    return () => {
      clearTimeout(timer)
      setExpired(false)
    }
  }, [loading])
  return loading && expired
}
