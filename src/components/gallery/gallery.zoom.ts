// The zoom of a photo (contract: ir/contracts/gallery.json, gallery/zoom): the scale, and the distance of the photo from
// the center of its stage. The document viewer uses it too. Each function is pure: gallery.gesture.ts has the input.

export interface Size {
  width: number
  height: number
}
export interface Point {
  x: number
  y: number
}
export interface Zoom extends Point {
  scale: number
}

export const REST: Zoom = { scale: 1, x: 0, y: 0 }
export const MAX_ZOOM = 4
/** The zoom after a double tap. */
export const TAP_ZOOM = 2
/** One step of a zoom action or of a key. */
const STEP = 1.5

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

/** The size of a photo that shows complete in the stage. */
export function fit(photo: Size, stage: Size): Size {
  if (!photo.width || !photo.height) return stage
  const scale = Math.min(stage.width / photo.width, stage.height / photo.height)
  return { width: photo.width * scale, height: photo.height * scale }
}

/** The rubber band of the language: a third of the distance past the limit. */
export const band = (value: number, min: number, max: number): number => {
  const limit = clamp(value, min, max)
  return limit + (value - limit) / 3
}

/** The largest distance from the center at which the photo has no gap to the edge of the stage. */
function room(scale: number, fitted: Size, stage: Size): Point {
  return { x: Math.max(0, (fitted.width * scale - stage.width) / 2), y: Math.max(0, (fitted.height * scale - stage.height) / 2) }
}

/** Puts the zoom in its limits: from 1 to 4 times, and the photo stays in view. */
export function settle(zoom: Zoom, fitted: Size, stage: Size): Zoom {
  const scale = clamp(zoom.scale, 1, MAX_ZOOM)
  const max = room(scale, fitted, stage)
  return { scale, x: clamp(zoom.x, -max.x, max.x), y: clamp(zoom.y, -max.y, max.y) }
}

/** The zoom that shows while a finger moves the photo past a limit. */
export function stretch(zoom: Zoom, fitted: Size, stage: Size): Zoom {
  const max = room(clamp(zoom.scale, 1, MAX_ZOOM), fitted, stage)
  return { scale: band(zoom.scale, 1, MAX_ZOOM), x: band(zoom.x, -max.x, max.x), y: band(zoom.y, -max.y, max.y) }
}

/** Changes the scale at a point of the stage: the part of the photo at this point does not move. */
export function zoomAt(zoom: Zoom, scale: number, point: Point): Zoom {
  const ratio = scale / zoom.scale
  return { scale, x: point.x - (point.x - zoom.x) * ratio, y: point.y - (point.y - zoom.y) * ratio }
}

/** The next scale for a zoom action. */
export const stepUp = (scale: number): number => Math.min(MAX_ZOOM, scale * STEP)
/** A scale near 1 becomes 1, thus the user can always get the complete photo. */
export const stepDown = (scale: number): number => (scale / STEP < 1.05 ? 1 : scale / STEP)
