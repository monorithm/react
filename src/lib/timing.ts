// The timing rule of the language: the time of a transition follows from its travel. All the values come from the tokens
// (src/tokens/values.ts). A spring replaces this rule after a drag, and for a motion that a new input can change.
import { tokens } from '@monorithm/react/tokens/values'

/** productive: the frequent tasks (the default). expressive: a rare and important moment, for example the first success. */
export type MotionMode = 'productive' | 'expressive'

const BASE = tokens['timing.base'].value.value
const STEP = tokens['timing.step'].value.value
const UNIT = tokens['timing.unit'].value.value
const LIMITS: Record<MotionMode, number> = { productive: tokens['timing.max'].value.value, expressive: tokens['timing.expressive-max'].value.value }
const FACTORS: Record<MotionMode, number> = { productive: 1, expressive: tokens['timing.expressive-factor'].value }

/**
 * The time of a transition in ms: T(D) = 150 + 38 log2(1 + D / 8). The travel D is the largest movement of one edge of the
 * element, in CSS px. The sign of the travel has no effect. The result is a whole number, in the limits of the mode.
 */
export function transitionTime(travel: number, mode: MotionMode = 'productive'): number {
  const distance = Number.isNaN(travel) ? 0 : Math.abs(travel)
  const time = (BASE + STEP * Math.log2(1 + distance / UNIT)) * FACTORS[mode]
  return Math.round(Math.min(LIMITS[mode], time))
}

/** The times of a transition with reduced motion: the opacity only, with no movement and no spring. */
export const reducedTime = { in: tokens['timing.reduced-in'].value.value, out: tokens['timing.reduced-out'].value.value } as const
