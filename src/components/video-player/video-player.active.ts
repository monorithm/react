// The time that the controls show during play (video-player/hide): they go away when the user does nothing for the time of
// the token duration.controls.
import { useCallback, useEffect, useRef, useState } from 'react'
import { tokens } from '@monorithm/react/tokens/values'

const HIDE = tokens['duration.controls'].value.value

export interface Activity {
  /** True for a short time after an action of the user. */
  active: boolean
  /** Starts the time again. */
  wake: () => void
  /** Ends the time immediately. */
  sleep: () => void
}

export function useActivity(): Activity {
  const [active, setActive] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const sleep = useCallback(() => {
    clearTimeout(timer.current)
    setActive(false)
  }, [])
  const wake = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setActive(false), HIDE)
    setActive(true)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return { active, wake, sleep }
}
