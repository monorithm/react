// The tests of the place of the tip (contract: tooltip, the clause position). The box of the tip includes its gap.
import { describe, expect, it } from 'vitest'
import { space1 } from '@monorithm/react/tokens/numbers'
import { type Area, placeOf } from './tooltip.place'

const VIEW: Area = { left: 0, top: 0, width: 1000, height: 600 }
const TIP = { width: 100, height: 30 }
const trigger = (left: number, top: number): Area => ({ left, top, width: 20, height: 20 })

describe('the place of the tip', () => {
  it('tooltip/position: it is above the trigger, at its center', () => {
    expect(placeOf(trigger(500, 300), TIP, VIEW, 'top')).toEqual({ side: 'top', left: 460, top: 270, covers: false })
    expect(placeOf(trigger(500, 300), TIP, VIEW, 'bottom')).toEqual({ side: 'bottom', left: 460, top: 320, covers: false })
  })

  it('tooltip/position: with no space on its side, it goes to the other side', () => {
    const need = TIP.height + space1
    const sideAt = (top: number, side: 'top' | 'bottom') => placeOf(trigger(500, top), TIP, VIEW, side).side
    expect([sideAt(need, 'top'), sideAt(need - 1, 'top')]).toEqual(['top', 'bottom'])
    const last = VIEW.height - 20 - need
    expect([sideAt(last, 'bottom'), sideAt(last + 1, 'bottom')]).toEqual(['bottom', 'top'])
  })

  it('tooltip/position: with no space on the two sides, it takes the side with more space', () => {
    const low = { ...VIEW, height: 60 }
    expect(placeOf(trigger(500, 25), TIP, low, 'bottom').side).toBe('top')
    expect(placeOf(trigger(500, 15), TIP, low, 'top').side).toBe('bottom')
    // The same space on the two sides: the side of the app stays.
    expect([placeOf(trigger(500, 20), TIP, low, 'top').side, placeOf(trigger(500, 20), TIP, low, 'bottom').side]).toEqual(['top', 'bottom'])
  })

  it('tooltip/position: at a trigger as high as the window, it is on the trigger and in the window, and it tells it', () => {
    const high = { left: 500, top: 5, width: 20, height: 590 }
    expect(placeOf(high, TIP, VIEW, 'top')).toEqual({ side: 'top', left: 460, top: space1, covers: true })
    expect(placeOf(high, TIP, VIEW, 'bottom')).toEqual({ side: 'bottom', left: 460, top: 600 - space1 - TIP.height, covers: true })
  })

  it('tooltip/position: it stays in the window at the two edges', () => {
    expect(placeOf(trigger(0, 300), TIP, VIEW, 'top').left).toBe(space1)
    expect(placeOf(trigger(980, 300), TIP, VIEW, 'top').left).toBe(1000 - space1 - TIP.width)
  })

  it('tooltip/position: with a zoom of two fingers, it stays in the part that the user sees', () => {
    const part = { left: 300, top: 200, width: 400, height: 240 }
    expect(placeOf(trigger(310, 210), TIP, part, 'top')).toEqual({ side: 'bottom', left: 300 + space1, top: 230, covers: false })
    expect(placeOf(trigger(670, 410), TIP, part, 'bottom')).toEqual({ side: 'top', left: 700 - space1 - TIP.width, top: 380, covers: false })
  })

  it('tooltip/position: it stays at a trigger that scrolls out of the window', () => {
    // It does not wait at the edge of the window: its end stays at the center of the trigger.
    expect(placeOf(trigger(-200, 300), TIP, VIEW, 'top').left).toBe(-190)
    expect(placeOf(trigger(1200, 300), TIP, VIEW, 'top').left).toBe(1110)
  })
})
