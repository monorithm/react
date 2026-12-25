// A component that needs its element, and also takes a ref from the app, gives the element to the two.
import type { Ref } from 'react'

/** Gives an element to a ref. Call the result when React removes the element. */
export function giveRef<T>(ref: Ref<T> | undefined, element: T): () => void {
  if (typeof ref === 'function') {
    const clean = ref(element)
    return typeof clean === 'function' ? clean : () => ref(null)
  }
  if (ref) ref.current = element
  return () => {
    if (ref) ref.current = null
  }
}
