// The zoom of the pages (contract: ir/contracts/document-viewer.json, document-viewer/zoom): the actions, the keys, a pinch,
// a double tap, and the wheel with the Control key. The zoom changes the width of the pages in an area that the browser
// scrolls. Thus one finger moves a page with the scroll of the browser, and the text of a rendered page stays sharp.
import { band, MAX_ZOOM, type Point, stepDown, stepUp, TAP_ZOOM } from '../gallery/gallery.zoom'
import { prefersReducedMotion } from '@monorithm/react/lib/reduced-motion'

/** Two taps in this time and at this distance are a double tap. */
const DOUBLE_TIME = 300
const DOUBLE_DISTANCE = 32
/** The change of the zoom for one px of the wheel. One notch of a mouse gives 100 px, thus one event has a limit. */
const WHEEL = 0.01
const WHEEL_MAX = 40
/** A release near 100 % gives 100 %, thus the user can always get the complete width of a page. */
const NEAR = 1.05
/** The controls of a rendered page. A tap on one of them is not a part of a double tap. */
const CONTROLS = 'a, button, input, select, textarea, label, summary, [role=button], [contenteditable]'

/** A place in a page: the parts of its width and of its height, from its top left corner. */
interface Place {
  /** The position of the page, from 0. The app can give new addresses, and the pages are then new elements. */
  page: number
  x: number
  y: number
}

/** The pages in an area. A component in a rendered page can have a part with the same name. */
export const pagesOf = (area: HTMLElement | null): HTMLElement[] => [...(area?.querySelectorAll<HTMLElement>(':scope > ol > li > [data-part="page"]') ?? [])]

const limit = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(1, zoom))
const middleOf = (a: Touch, b: Touch): Point => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })
const distanceOf = (a: Touch, b: Touch): number => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1

/** The clock of spring-sheet: an animation with no effect on the look. With reduced motion, there is no clock. */
function clockOf(area: HTMLElement): Animation | null {
  if (typeof area.animate !== 'function' || prefersReducedMotion(area)) return null
  const css = getComputedStyle(area)
  const [time, easing] = ['--mono-spring-sheet-duration', '--mono-spring-sheet'].map((name) => css.getPropertyValue(name).trim())
  // A document without the CSS of the language has no spring.
  if (!time || !easing) return null
  return area.animate(null, { duration: Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000), easing })
}

export class PageZoom {
  /** The zoom at the end of the motion: 1 is 100 %. The header shows it. */
  goal = 1
  private readonly area: () => HTMLElement | null
  private readonly change: (goal: number) => void
  private shown = 1
  private frame = 0
  private pinch: { place: Place | null; zoom: number; distance: number } | null = null
  private center: Point = { x: 0, y: 0 }
  private pointer = 'mouse'
  private tap: (Point & { time: number }) | null = null
  /** The width of the area, and the place at its top. The place stays there when the width changes. */
  private width = 0
  private top: Place | null = null

  constructor(area: () => HTMLElement | null, change: (goal: number) => void) {
    this.area = area
    this.change = change
  }

  /** The place at a point of the window, in the nearest page. A point next to the page gives a part below 0 or above 1. */
  private placeAt({ x, y }: Point): Place | null {
    let place: Place | null = null
    let nearest = Number.POSITIVE_INFINITY
    for (const [page, el] of pagesOf(this.area()).entries()) {
      const box = el.getBoundingClientRect()
      const gap = Math.max(box.top - y, y - box.bottom, 0)
      if (gap >= nearest) continue
      nearest = gap
      place = { page, x: (x - box.left) / (box.width || 1), y: (y - box.top) / (box.height || 1) }
    }
    return place
  }

  /** A point on the center line of the area: 0 is its top, and 1 is its bottom. */
  private pointAt(part: number): Point {
    const box = this.area()?.getBoundingClientRect()
    return box ? { x: box.x + box.width / 2, y: box.y + box.height * part } : { x: 0, y: 0 }
  }

  /** Shows a zoom, and scrolls the area until the place is at the point again. */
  private show(zoom: number, place: Place | null, point: Point): void {
    const area = this.area()
    if (!area) return
    this.shown = zoom
    area.style.setProperty('--viewer-zoom', String(zoom))
    const box = place && pagesOf(area)[place.page]?.getBoundingClientRect()
    if (place && box) {
      area.scrollLeft += box.left + box.width * place.x - point.x
      area.scrollTop += box.top + box.height * place.y - point.y
    }
    this.mark()
  }

  private tell(goal: number): void {
    if (goal === this.goal) return
    this.goal = goal
    this.change(goal)
  }

  private go(goal: number, point: Point = this.pointAt(0.5)): number {
    cancelAnimationFrame(this.frame)
    this.tell(goal)
    const area = this.area()
    if (!area || goal === this.shown) return goal
    const [from, place, clock] = [this.shown, this.placeAt(point), clockOf(area)]
    const step = () => {
      // The clock has no progress after its end.
      const progress = clock?.effect?.getComputedTiming().progress ?? 1
      this.show(from + (goal - from) * progress, place, point)
      if (progress < 1) this.frame = requestAnimationFrame(step)
    }
    step()
    return goal
  }

  /** The zoom actions and the keys. The result is the new zoom. */
  readonly up = (): number => this.go(stepUp(this.goal))
  readonly down = (): number => this.go(stepDown(this.goal))
  readonly reset = (): number => this.go(1)

  private readonly mark = (): void => {
    // At a change of the width, the browser can send a scroll event before the observer of the size. The place must stay.
    if (this.area()?.clientWidth === this.width) this.top = this.placeAt(this.pointAt(0))
  }

  /** The number of fingers changed: a pinch starts, or it ends. */
  private readonly onTouch = (event: TouchEvent): void => {
    const [a, b] = event.touches
    if (a && b) {
      cancelAnimationFrame(this.frame)
      this.tap = null
      this.center = middleOf(a, b)
      this.pinch = { place: this.placeAt(this.center), zoom: this.shown, distance: distanceOf(a, b) }
    } else if (this.pinch) {
      this.pinch = null
      this.go(this.shown < NEAR ? 1 : limit(this.shown), this.center)
    }
  }

  private readonly onMove = (event: TouchEvent): void => {
    const [a, b] = event.touches
    if (!this.pinch || !a || !b) return
    // Two fingers change the zoom and move the page. The browser scrolls with one finger only.
    if (event.cancelable) event.preventDefault()
    this.center = middleOf(a, b)
    this.show(band((this.pinch.zoom * distanceOf(a, b)) / this.pinch.distance, 1, MAX_ZOOM), this.pinch.place, this.center)
    this.tell(limit(this.shown))
  }

  private readonly onWheel = (event: WheelEvent): void => {
    // A trackpad sends a pinch as a wheel event with the Control key.
    if (!event.ctrlKey) return
    event.preventDefault()
    cancelAnimationFrame(this.frame)
    const point = { x: event.clientX, y: event.clientY }
    const delta = Math.min(WHEEL_MAX, Math.max(-WHEEL_MAX, event.deltaY))
    this.show(limit(this.shown * Math.exp(-delta * WHEEL)), this.placeAt(point), point)
    this.tell(this.shown)
  }

  private readonly onClick = (event: MouseEvent): void => {
    // A double click of a mouse selects a word of a rendered page.
    if (this.pointer === 'mouse' || (event.target instanceof Element && event.target.closest(CONTROLS))) return
    const [first, tap] = [this.tap, { x: event.clientX, y: event.clientY, time: event.timeStamp }]
    const double = first && tap.time - first.time < DOUBLE_TIME && Math.hypot(tap.x - first.x, tap.y - first.y) < DOUBLE_DISTANCE
    this.tap = double ? null : tap
    if (double) this.go(this.goal > 1 ? 1 : TAP_ZOOM, tap)
  }

  /** Adds the listeners. React adds passive listeners for a touch and for the wheel, and these two must stop the browser. */
  listen(area: HTMLElement): () => void {
    const stop = new AbortController()
    const { signal } = stop
    area.addEventListener('touchstart', this.onTouch, { signal, passive: true })
    area.addEventListener('touchmove', this.onMove, { signal, passive: false })
    area.addEventListener('touchend', this.onTouch, { signal })
    area.addEventListener('touchcancel', this.onTouch, { signal })
    area.addEventListener('wheel', this.onWheel, { signal, passive: false })
    area.addEventListener('pointerdown', (event) => (this.pointer = event.pointerType), { signal })
    area.addEventListener('click', this.onClick, { signal })
    area.addEventListener('scroll', this.mark, { signal, passive: true })
    this.width = area.clientWidth
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (area.clientWidth === this.width) return
            // For example, the user turned the phone.
            this.width = area.clientWidth
            this.show(this.shown, this.top, this.pointAt(0))
          })
    observer?.observe(area)
    return () => {
      stop.abort()
      observer?.disconnect()
      cancelAnimationFrame(this.frame)
    }
  }
}
