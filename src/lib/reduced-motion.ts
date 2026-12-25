// Reduced motion: the option of the system, or the attribute data-motion='reduced' on the element or on an ancestor. The
// two have the same effect in the CSS of the components (motion-reduce: and [[data-motion=reduced]_&]:).

const QUERY = '(prefers-reduced-motion: reduce)'

const media = (): MediaQueryList | undefined => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : undefined)

/** True when motion is reduced for the element at this time. With no element, the root of the document applies. */
export function prefersReducedMotion(element?: Element | null): boolean {
  if (media()?.matches) return true
  if (typeof document === 'undefined') return false
  return (element ?? document.documentElement).closest('[data-motion=reduced]') !== null
}

const listeners = new Set<() => void>()
let stop: (() => void) | undefined

function start(): () => void {
  const notify = () => {
    for (const listener of [...listeners]) listener()
  }
  const query = media()
  query?.addEventListener('change', notify)
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'], subtree: true })
  return () => {
    query?.removeEventListener('change', notify)
    observer.disconnect()
  }
}

/** Calls the listener when the option of the system or an attribute data-motion changes. All listeners share one observer. */
export function onReducedMotionChange(listener: () => void): () => void {
  listeners.add(listener)
  stop ??= start()
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    stop?.()
    stop = undefined
  }
}
