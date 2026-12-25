// The video that is in view (feed-video/start). One video of the page is the current one: the video with the largest part
// in view. All the feed videos share one observer, thus a long feed costs little.
import { type RefObject, useEffect, useState } from 'react'

/** The part of a video that must be in view, from 0 to 1. */
export const MIN_PART = 0.6
const STEPS = [0, 0.25, 0.5, MIN_PART, 0.75, 0.9, 1]

interface Watched {
  part: number
  listener: (inView: boolean) => void
}
const videos = new Map<Element, Watched>()
let current: Element | null = null
/** The video that the user selected with a press. It stays the current video while the same part of it is in view. */
let chosen: { element: Element; floor: number } | null = null
let observer: IntersectionObserver | undefined

const partOf = (element: Element | null | undefined): number => (element && videos.get(element)?.part) || 0

function best(): Element | null {
  if (document.visibilityState === 'hidden') return null
  if (chosen && partOf(chosen.element) >= chosen.floor) return chosen.element
  chosen = null
  let found: Element | null = null
  for (const [element, { part }] of videos) {
    // With two equal parts, the current video stays.
    if (part >= MIN_PART && (part > partOf(found) || (part === partOf(found) && element === current))) found = element
  }
  return found
}

function select(): void {
  const next = best()
  if (next === current) return
  const last = current
  current = next
  if (last) videos.get(last)?.listener(false)
  if (next) videos.get(next)?.listener(true)
}

function watch(element: Element, listener: Watched['listener']): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {}
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio, intersectionRect, rootBounds } of entries) {
          const video = videos.get(target)
          // A video that is higher than the window is in view when it fills the window.
          if (video) video.part = Math.max(intersectionRatio, rootBounds?.height ? intersectionRect.height / rootBounds.height : 0)
        }
        select()
      },
      { threshold: STEPS },
    )
    document.addEventListener('visibilitychange', select)
  }
  videos.set(element, { part: 0, listener })
  observer.observe(element)
  return () => {
    observer?.unobserve(element)
    videos.delete(element)
    if (current === element) current = null
    if (videos.size > 0) return select()
    observer?.disconnect()
    observer = undefined
    document.removeEventListener('visibilitychange', select)
  }
}

/** Makes this video the current one: the user pressed it. The video that was the current one stops. */
export function choose(element: Element | null): void {
  if (!element || !videos.has(element)) return
  chosen = { element, floor: Math.min(MIN_PART, partOf(element)) }
  select()
}

/** True while this element is the current video. */
export function useInView(ref: RefObject<Element | null>): boolean {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (ref.current) return watch(ref.current, setInView)
  }, [ref])
  return inView
}
