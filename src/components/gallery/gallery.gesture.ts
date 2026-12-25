// The input of the zoom (contract: ir/contracts/gallery.json, gallery/zoom): a double tap, a pinch, a drag, the wheel, and
// the steps of the zoom actions. The engine writes the position to the photo directly, thus a frame of a gesture does not
// render. The CSS gives the spring of a release (gallery.variants.ts), thus reduced motion applies.
import type { PointerEvent as ReactPointerEvent } from 'react'
import { fit, type Point, REST, settle, type Size, stepDown, stepUp, stretch, TAP_ZOOM, type Zoom, zoomAt } from './gallery.zoom'

/** Two taps in this time and at this distance are a double tap. */
const DOUBLE_TIME = 300
const DOUBLE_DISTANCE = 32
/** The change of the scale for one px of the wheel. */
const WHEEL = 0.01

export interface ZoomHost {
  /** The element that fills the screen. */
  stage: () => HTMLElement | null
  /** The photo that shows. */
  photo: () => HTMLElement | null
  /** The size of the photo in its file. */
  natural: () => Size
  /** The slop of the geometry, in px. */
  slop: () => number
  /** The scale changed. During a gesture, the call comes at the start and at the end. */
  change: (scale: number) => void
}

function draw(photo: HTMLElement, { scale, x, y }: Zoom, held: boolean): void {
  photo.toggleAttribute('data-held', held)
  photo.style.translate = x || y ? `${x}px ${y}px` : ''
  photo.style.scale = scale === 1 ? '' : String(scale)
}

export class ZoomEngine {
  zoom: Zoom = REST
  private readonly host: ZoomHost
  private readonly pointers = new Map<number, Point>()
  private start: { zoom: Zoom; center: Point; distance: number } | null = null
  private moved = false
  private painted: HTMLElement | null = null
  private tap: { time: number; x: number; y: number } | null = null

  constructor(host: ZoomHost) {
    this.host = host
  }

  private sizes(): { fitted: Size; stage: Size; box: DOMRect } | null {
    const box = this.host.stage()?.getBoundingClientRect()
    return box ? { box, stage: box, fitted: fit(this.host.natural(), box) } : null
  }

  /** The point in px from the center of the stage. */
  private fromCenter({ x, y }: Point, box: DOMRect): Point {
    return { x: x - box.x - box.width / 2, y: y - box.y - box.height / 2 }
  }

  private paint(zoom: Zoom, held: boolean): void {
    const photo = this.host.photo()
    // The app can change the list of the photos. The photo with the zoom is then at a different position.
    if (this.painted && this.painted !== photo) draw(this.painted, REST, false)
    if (photo) draw(photo, zoom, held)
    this.painted = photo
  }

  /** Goes to a zoom in the limits, with the spring of the CSS. */
  private go(zoom: Zoom): void {
    const sizes = this.sizes()
    if (!sizes) return
    this.zoom = settle(zoom, sizes.fitted, sizes.stage)
    this.paint(this.zoom, false)
    this.host.change(this.zoom.scale)
  }

  /** gallery/zoom: the photo stays in view when the stage has a new size, for example after a turn of the phone. */
  resize = (): void => {
    if (this.zoom.scale > 1 && this.pointers.size === 0) this.go(this.zoom)
  }

  /** gallery/zoom: a different photo starts with no zoom. */
  reset(): void {
    this.pointers.clear()
    this.start = null
    if (this.zoom === REST) return
    this.zoom = REST
    this.paint(REST, false)
    this.host.change(1)
  }

  stepUp = (): void => this.go(zoomAt(this.zoom, stepUp(this.zoom.scale), { x: 0, y: 0 }))
  stepDown = (): void => this.go(zoomAt(this.zoom, stepDown(this.zoom.scale), { x: 0, y: 0 }))

  /** The tap that opened the viewer is the first tap of a double tap. */
  remember(point: Point): void {
    this.tap = { ...point, time: performance.now() }
  }

  /** A double tap changes between the complete photo and 2 times, at the point of the tap. */
  private onTap(point: Point): void {
    const before = this.tap
    const now = performance.now()
    if (before && now - before.time < DOUBLE_TIME && Math.hypot(point.x - before.x, point.y - before.y) < DOUBLE_DISTANCE) {
      this.tap = null
      const sizes = this.sizes()
      if (sizes) this.go(this.zoom.scale > 1 ? REST : zoomAt(this.zoom, TAP_ZOOM, this.fromCenter(point, sizes.box)))
      return
    }
    this.tap = { ...point, time: now }
  }

  /** The center and the distance of the fingers. One finger has no distance. */
  private fingers(): { center: Point; distance: number } {
    const [a, b] = [...this.pointers.values()]
    if (!a) return { center: { x: 0, y: 0 }, distance: 0 }
    if (!b) return { center: a, distance: 0 }
    return { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(a.x - b.x, a.y - b.y) }
  }

  /** Each finger that comes or goes starts a new gesture from the position that shows. */
  private restart(): void {
    this.start = this.pointers.size ? { zoom: this.zoom, ...this.fingers() } : null
  }

  onPointerDown = (event: ReactPointerEvent<HTMLElement>): void => {
    // The release of an earlier press can go to a different part. A primary pointer is the first one of a gesture.
    if (event.isPrimary) this.pointers.clear()
    if (event.button !== 0 || this.pointers.size >= 2) return
    if (this.pointers.size === 0) this.moved = false
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    this.restart()
  }

  onPointerMove = (event: ReactPointerEvent<HTMLElement>): void => {
    if (!this.pointers.has(event.pointerId) || !this.start) return
    // The user released the button of the mouse on a different part.
    if (event.pointerType === 'mouse' && event.buttons === 0) return this.onPointerCancel(event)
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const sizes = this.sizes()
    if (!sizes) return
    const { zoom, center, distance } = this.start
    const now = this.fingers()
    const [dx, dy] = [now.center.x - center.x, now.center.y - center.y]
    if (distance > 0) {
      // Two fingers: the point between them stays below them.
      if (!this.moved) this.host.change(Math.max(zoom.scale, 1.01))
      this.moved = true
      const scaled = zoomAt(zoom, zoom.scale * (now.distance / distance), this.fromCenter(center, sizes.box))
      this.zoom = { ...scaled, x: scaled.x + dx, y: scaled.y + dy }
    } else {
      if (!this.moved && Math.hypot(dx, dy) < this.host.slop()) return
      if (!this.moved) {
        // The photo does not jump at the end of the slop.
        this.moved = true
        this.restart()
        if (zoom.scale > 1) event.currentTarget.setPointerCapture?.(event.pointerId)
        return
      }
      // With no zoom, a drag with one finger is a swipe. The browser scrolls the track.
      if (zoom.scale <= 1) return
      this.zoom = { ...zoom, x: zoom.x + dx, y: zoom.y + dy }
    }
    this.paint(stretch(this.zoom, sizes.fitted, sizes.stage), true)
  }

  onPointerUp = (event: ReactPointerEvent<HTMLElement>): void => {
    if (!this.pointers.delete(event.pointerId)) return
    if (this.pointers.size > 0) return this.restart()
    this.start = null
    if (this.moved) this.go(this.zoom)
    else this.onTap({ x: event.clientX, y: event.clientY })
  }

  /** The browser took the gesture, for example for a scroll. */
  onPointerCancel = (event: ReactPointerEvent<HTMLElement>): void => {
    if (!this.pointers.delete(event.pointerId)) return
    if (this.pointers.size > 0) return this.restart()
    this.start = null
    if (this.moved && this.zoom !== REST) this.go(this.zoom)
  }

  /** The wheel with Control is a pinch on a trackpad. With zoom, the wheel moves the photo. */
  onWheel = (event: WheelEvent): void => {
    const sizes = this.sizes()
    if (!sizes || (!event.ctrlKey && this.zoom.scale <= 1)) return
    event.preventDefault()
    const { scale, x, y } = this.zoom
    const next = event.ctrlKey ? zoomAt(this.zoom, scale * Math.exp(-event.deltaY * WHEEL), this.fromCenter({ x: event.clientX, y: event.clientY }, sizes.box)) : { scale, x: x - event.deltaX, y: y - event.deltaY }
    this.zoom = settle(next, sizes.fitted, sizes.stage)
    this.paint(this.zoom, true)
    this.host.change(this.zoom.scale)
  }
}
