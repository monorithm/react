// The hook of reduced motion, for a motion that JavaScript controls. For a CSS transition, use motion-reduce: and
// [[data-motion=reduced]_&]: in the classes.
import { type RefObject, useCallback, useSyncExternalStore } from 'react'
import { onReducedMotionChange, prefersReducedMotion } from '../lib/reduced-motion'

/**
 * True when motion is reduced. Give the ref of the element, so that an attribute data-motion='reduced' on one of its
 * ancestors applies. With no ref, the option of the system and the root of the document apply. The server gives false.
 */
export function useReducedMotion(ref?: RefObject<Element | null>): boolean {
  const get = useCallback(() => prefersReducedMotion(ref?.current), [ref])
  // The first render has no element. React reads the value again after the commit, when the ref has its element.
  return useSyncExternalStore(onReducedMotionChange, get, () => false)
}
