// The video that is in view (feed-video/start). A feed, a dialog, and the page are areas, and each area has one video in
// view: the video with the largest part in view. One area plays: the feed or the dialog in which a video came into view last,
// or the page when there is none. Thus the video of a feed over the page plays, and the video below the feed stops. All the feed videos share one observer, thus a
// long feed costs little.
import { type RefObject, useEffect, useState } from 'react'

/** The part of a video that must be in view, from 0 to 1. */
export const MIN_PART = 0.6
const STEPS = [0, 0.25, 0.5, MIN_PART, 0.75, 0.9, 1]
/** The elements that are an area. A video that is in none of them is in the area of the page. */
const AREAS = '[data-part=feed],[role=dialog],[role=alertdialog],dialog'

/** no: not the video in view. shown: the video in view of its area, but a different area plays. plays: this video plays. */
export type InView = 'no' | 'shown' | 'plays'

interface Area {
  video: Element | null
  /** The number of the turn in which a video came into view here, or in which the user pressed one. The page counts only a press. */
  turn: number
}
interface Watched {
  part: number
  area: Area
  inView: InView
  listener: (inView: InView) => void
}
const videos = new Map<Element, Watched>()
const areas = new WeakMap<Element, Area>()
let turn = 0
/** The video that the user selected with a press. It stays the video in view while the same part of it is in view. */
let chosen: { element: Element; floor: number } | null = null
let observer: IntersectionObserver | undefined

const partOf = (element: Element | null): number => (element && videos.get(element)?.part) || 0

function areaOf(element: Element): Area {
  const root = element.closest(AREAS) ?? document.documentElement
  const area = areas.get(root) ?? { video: null, turn: 0 }
  areas.set(root, area)
  return area
}

/** The video in view of an area. With two equal parts, the last one stays. */
function find(area: Area): Element | null {
  let found: Element | null = null
  for (const [element, { part, area: own }] of videos) {
    if (own !== area) continue
    if (element === chosen?.element) return element
    if (part >= MIN_PART && (part > partOf(found) || (part === partOf(found) && element === area.video))) found = element
  }
  return found
}

function select(): void {
  if (chosen && partOf(chosen.element) < chosen.floor) chosen = null
  turn += 1
  const page = areas.get(document.documentElement)
  const totals = new Map<Area, number>()
  for (const { area, part } of videos.values()) totals.set(area, (totals.get(area) ?? 0) + part)
  let first: Area | undefined
  for (const [area, total] of totals) {
    const video = find(area)
    // The page can move below an open feed, for example after a turn of the phone. This does not stop the feed.
    if (video && video !== area.video && area !== page) area.turn = turn
    area.video = video
    // Between two posts of a feed, no video is in view, but the feed is: the video below the feed does not start. When a
    // feed and the page come into view at the same time, the feed plays.
    if ((video || total >= MIN_PART) && (!first || area.turn > first.turn || (area.turn === first.turn && first === page))) first = area
  }
  const visible = document.visibilityState !== 'hidden'
  for (const [element, video] of videos) {
    const inView = !visible || element !== video.area.video ? 'no' : video.area === first ? 'plays' : 'shown'
    if (inView === video.inView) continue
    video.inView = inView
    video.listener(inView)
  }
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
  const area = areaOf(element)
  videos.set(element, { part: 0, area, inView: 'no', listener })
  observer.observe(element)
  return () => {
    observer?.unobserve(element)
    videos.delete(element)
    if (area.video === element) area.video = null
    if (chosen?.element === element) chosen = null
    if (videos.size > 0) return select()
    observer?.disconnect()
    observer = undefined
    document.removeEventListener('visibilitychange', select)
  }
}

/** Makes this video the one that plays: the user pressed it. The video that played stops. */
export function choose(element: Element | null): void {
  const video = element && videos.get(element)
  if (!video) return
  chosen = { element, floor: Math.min(MIN_PART, video.part) }
  video.area.turn = turn + 1
  select()
}

/** Tells if this element is the video in view, and if it is the one that plays. */
export function useInView(ref: RefObject<Element | null>): InView {
  const [inView, setInView] = useState<InView>('no')
  useEffect(() => {
    if (ref.current) return watch(ref.current, setInView)
  }, [ref])
  return inView
}
