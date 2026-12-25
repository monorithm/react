// @vitest-environment node
// The browser test of the Slider: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract. The track of each cell is 400 px wide and starts at the left edge of the cell. The sample price goes from 0
// to 500 in steps of 10: one step is 8 px.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;left:${left}px;top:${top}px;width:400px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(40, 20),
      touch: at(40, 120, 'data-density="touch"'),
      light: at(40, 240, 'data-density="pointer" data-theme="light"'),
      range: at(40, 340),
      disabled: at(40, 440),
      reduced: at(40, 540, 'data-density="pointer" data-motion="reduced"'),
      rtl: at(600, 20, 'data-density="pointer" dir="rtl"'),
      nested: at(600, 120, 'data-density="pointer" dir="rtl"'),
      stepped: at(600, 240, 'data-density="touch"'),
      app: at(600, 360),
      saves: at(600, 460),
      // The track ends 20 px from the right edge of the window, and the thumb is at the right end.
      edge: at(860, 640, 'data-density="pointer" dir="rtl"'),
      // Only 8 px of space at the two sides.
      near: 'data-density="touch" style="position:absolute;left:8px;right:8px;top:800px"',
    },
    `
import { useState } from 'react'
import { Slider } from '@monorithm/react/components/slider/slider'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
window.moments = []
const log = (e) => window.moments.push(e.moment)
const price = { label: 'Maximum price', max: 500, step: 10, format: (v) => 'EUR ' + v }
const one = (props) => <MomentProvider onMoment={log}><Slider {...price} defaultValue={240} limits {...props} /></MomentProvider>
function App() {
  const [value, setValue] = useState(240)
  return <>{one({ value, onValueChange: setValue })}<button type="button" onClick={() => setValue(100)}>Reset</button></>
}
// The app disables the slider while it saves the value. The test ends the save.
function Saves() {
  const [off, setOff] = useState(false)
  const save = () => {
    setOff(true)
    window.endSave = () => setOff(false)
  }
  return <form>{one({ name: 'price', min: 5, defaultValue: 475, disabled: off, onValueCommitted: save })}</form>
}
const cells = {
  app: <App />, saves: <Saves />, pointer: one(), touch: one(), light: one(), reduced: one(), rtl: one(),
  range: one({ defaultValue: [100, 400], onFocus: () => window.moments.push('focus'), onBlur: () => window.moments.push('blur') }),
  near: one({ defaultValue: 500 }),
  disabled: one({ disabled: true, disabledReason: 'Select a category first.' }),
  nested: <div dir="ltr">{one()}</div>,
  stepped: one({ min: 1, max: 5, step: 1, defaultValue: 1, stepped: true }),
  edge: one({ defaultValue: 0 }),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const TRACK = '[data-part="track"]'
const FILL = '[data-part="fill"]'
const THUMB = '[data-part="thumb"]'
const TARGET = '[data-part="target"]'
/** Waits for one frame: React shows a move of the pointer in the next task. */
const frame = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done))))
async function values(page: Page, id: string) {
  await frame(page)
  return page.locator(`#${id} input`).evaluateAll((all) => all.map((el) => Number(el.getAttribute('aria-valuenow'))))
}
/** Waits for the end of the motion of one cell. */
const still = (page: Page, id: string) =>
  page.waitForFunction((s) => document.querySelector(s)?.getAnimations({ subtree: true }).length === 0, `#${id}`)
/** The place of the center of each thumb on the track, in px from the left edge. */
async function centers(page: Page, id: string) {
  await frame(page)
  const track = await box(page, `#${id} ${TRACK}`)
  return page.locator(`#${id} ${THUMB}`).evaluateAll((all, x) => all.map((el) => Math.round(el.getBoundingClientRect().x + el.getBoundingClientRect().width / 2 - x)), track.x)
}
/** The left end and the right end of the fill on the track, in px from the left edge. */
async function filled(page: Page, id: string) {
  await frame(page)
  const track = await box(page, `#${id} ${TRACK}`)
  const fill = await box(page, `#${id} ${FILL}`)
  return [Math.round(fill.x - track.x), Math.round(fill.x + fill.width - track.x)]
}
/** The point on the track of a cell, x px from its left edge. */
async function point(page: Page, id: string, x: number): Promise<[number, number]> {
  const track = await box(page, `#${id} ${TRACK}`)
  return [track.x + x, track.y + track.height / 2]
}

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Slider in Chrome', () => {
  it('slider/target, slider/density, and slider/look: the sizes of the target, the thumb, the track, the band, and the texts', async () => {
    const page = await client.open()
    const sizes = async (id: string) => [
      (await box(page, `#${id} ${TARGET}`)).height,
      (await box(page, `#${id} ${THUMB}`)).width,
      (await box(page, `#${id} ${THUMB}`)).height,
      (await box(page, `#${id} ${TRACK}`)).height,
      await style(page, `#${id} [data-part="label"]`, 'font-size'),
      await style(page, `#${id} [data-part="value"]`, 'font-size'),
      await style(page, `#${id} [data-part="limits"]`, 'font-size'),
    ]
    expect(await sizes('pointer')).toEqual([24, 16, 16, 4, '13px', '13px', '12px'])
    expect(await sizes('touch')).toEqual([44, 20, 20, 4, '14px', '14px', '13px'])
    // The target includes the thumb and its focus ring at the two ends of the track.
    const [track, target] = [await box(page, `#pointer ${TRACK}`), await box(page, `#pointer ${TARGET}`)]
    expect([track.width, track.x - target.x, target.width]).toEqual([400, 12, 424])
    // The band is 20 px high. It is 10 px from the label row and 10 px from the limits.
    const [value, limits] = [await box(page, '#pointer [data-part="value"]'), await box(page, '#pointer [data-part="limits"]')]
    const middle = track.y + track.height / 2
    expect(middle - (value.y + value.height)).toBeCloseTo(20, 0)
    expect(limits.y - middle).toBeCloseTo(20, 0)
  })

  it('slider/look: the colors of the two themes, the white thumb with its shadow, and the parts in forced colors', async () => {
    const page = await client.open()
    const colors = async (id: string) => Promise.all([TRACK, FILL, THUMB].map((s) => style(page, `#${id} ${s}`, 'background-color')))
    expect(await colors('pointer')).toEqual(['rgb(46, 46, 46)', 'rgb(92, 163, 255)', 'rgb(255, 255, 255)'])
    expect(await colors('light')).toEqual(['rgb(224, 224, 224)', 'rgb(31, 111, 224)', 'rgb(255, 255, 255)'])
    expect(await style(page, `#pointer ${THUMB}`, 'box-shadow')).toContain('rgba(0, 0, 0, 0.18) 0px 0px 0px 1px, rgba(0, 0, 0, 0.4) 0px 1px 3px 0px')
    // The ring has the field line color of each theme: 3:1 or more on the light surface.
    expect(await style(page, `#pointer ${THUMB}`, 'box-shadow')).toContain('rgb(107, 107, 107) 0px 0px 0px 1px')
    expect(await style(page, `#light ${THUMB}`, 'box-shadow')).toContain('rgb(138, 138, 138) 0px 0px 0px 1px')
    await page.emulateMedia({ forcedColors: 'active' })
    const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    for (const color of await colors('pointer')) expect(color).not.toBe(ground)
  })

  it('slider/look and slider/direction: the fill goes from the start edge to the thumb, also from the right', async () => {
    const page = await client.open()
    expect([await filled(page, 'pointer'), await centers(page, 'pointer')]).toEqual([[0, 192], [192]])
    expect([await filled(page, 'range'), await centers(page, 'range')]).toEqual([[80, 320], [80, 320]])
    expect([await filled(page, 'rtl'), await centers(page, 'rtl')]).toEqual([[208, 400], [208]])
    // A left-to-right part of a right-to-left page keeps its direction.
    expect([await filled(page, 'nested'), await centers(page, 'nested')]).toEqual([[0, 192], [192]])
    // A text such as "50 km" keeps the order of its characters.
    for (const name of ['value', 'limits']) expect(await style(page, `#rtl [data-part="${name}"] > bdi`, 'unicode-bidi')).toBe('isolate')
  })

  it('slider/pointer and slider/direction: a press on the track moves the nearest thumb, and a drag moves the thumb with the pointer', async () => {
    const page = await client.open()
    await page.mouse.click(...(await point(page, 'pointer', 42)))
    await page.mouse.click(...(await point(page, 'range', 40)))
    await page.mouse.click(...(await point(page, 'range', 360)))
    await page.mouse.click(...(await point(page, 'rtl', 40)))
    await page.mouse.click(...(await point(page, 'nested', 40)))
    // 42 px is 52.5: the nearest step is 50.
    expect([await values(page, 'pointer'), await values(page, 'range')]).toEqual([[50], [50, 450]])
    expect([await values(page, 'rtl'), await values(page, 'nested')]).toEqual([[450], [50]])
    // A press on the thumb, 6 px from its center, does not move it.
    const [x, y] = await point(page, 'light', 198)
    await page.mouse.move(x, y)
    await page.mouse.down()
    expect(await values(page, 'light')).toEqual([240])
    await page.mouse.move(x + 80, y + 30, { steps: 5 })
    expect([await values(page, 'light'), await centers(page, 'light')]).toEqual([[340], [272]])
    await page.mouse.move(x + 900, y, { steps: 5 })
    await page.mouse.up()
    expect(await values(page, 'light')).toEqual([500])
  })

  it('slider/one-finger: a second finger on the page, or on the other thumb, does not move a thumb', async () => {
    const page = await client.open({ hasTouch: true })
    const session = await page.context().newCDPSession(page)
    const [x, y] = await point(page, 'range', 80)
    /** The fingers on the screen, each with its place. */
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...fingers: [number, number][]) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: fingers.map(([px, py], id) => ({ x: px, y: py, id })) })
    await touch('touchStart', [x, y])
    await touch('touchMove', [x + 40, y])
    // The page, far from the slider.
    await touch('touchStart', [x + 40, y], [900, 700])
    await touch('touchMove', [x + 40, y], [700, 690])
    expect(await values(page, 'range')).toEqual([150, 400])
    await touch('touchEnd')
    await touch('touchStart', [x + 40, y])
    await touch('touchMove', [x + 56, y])
    // The other thumb: the first finger continues with its own thumb.
    await touch('touchStart', [x + 56, y], [x + 240, y])
    await touch('touchMove', [x + 56, y], [x + 280, y])
    expect(await values(page, 'range')).toEqual([170, 400])
    await touch('touchMove', [x + 80, y], [x + 280, y])
    expect(await values(page, 'range')).toEqual([200, 400])
    await touch('touchEnd')
    // The next finger moves the other thumb.
    await touch('touchStart', [x + 240, y])
    await touch('touchMove', [x + 280, y])
    await touch('touchEnd')
    expect(await values(page, 'range')).toEqual([200, 450])
  })

  it('slider/range: in a drag, a thumb that goes past the other thumb changes its place with it', async () => {
    const page = await client.open()
    const [x, y] = await point(page, 'range', 80)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 280, y, { steps: 10 })
    expect([await values(page, 'range'), await filled(page, 'range')]).toEqual([[400, 450], [320, 360]])
    // The drag continues with the end thumb, and the end thumb has the focus.
    await page.mouse.move(x + 320, y, { steps: 4 })
    await page.mouse.up()
    expect(await values(page, 'range')).toEqual([400, 500])
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-valuenow'))).toBe('500')
  })

  it('slider/focus: the keyboard shows the focus ring on the thumb, and a press shows no ring', async () => {
    const page = await client.open()
    const ring = async () => [await style(page, `#pointer ${THUMB}`, 'outline-style'), await style(page, `#pointer ${THUMB}`, 'outline-width')]
    await page.mouse.click(...(await point(page, 'pointer', 40)))
    await page.waitForFunction(() => document.activeElement?.closest('#pointer'))
    expect((await ring())[0]).toBe('none')
    await page.keyboard.press('ArrowRight')
    expect(await ring()).toEqual(['solid', '2px'])
    expect([await style(page, `#pointer ${THUMB}`, 'outline-color'), await style(page, `#pointer ${THUMB}`, 'outline-offset')]).toEqual(['rgb(92, 163, 255)', '2px'])
    // A press on the other thumb keeps the focus in the slider: the app gets no blur.
    const active = (value: string) => page.waitForFunction((now) => document.activeElement?.getAttribute('aria-valuenow') === now, value)
    await page.mouse.click(...(await point(page, 'range', 80)))
    await active('100')
    await page.mouse.click(...(await point(page, 'range', 320)))
    await active('400')
    expect(await page.evaluate(() => (window as unknown as { moments: string[] }).moments)).toEqual(['focus'])
  })

  it('slider/motion: spring-control after a press, spring-quick after a key, and no easing in a drag', async () => {
    const page = await client.open()
    // The motion is 1,000 times slower. Thus a slow computer also sees it.
    const devtools = await page.context().newCDPSession(page)
    await devtools.send('Animation.enable')
    await devtools.send('Animation.setPlaybackRate', { playbackRate: 0.001 })
    /** The motion of one cell: the property and the duration in ms. Then the motion ends. */
    const moves = async (id = 'pointer') => {
      await frame(page)
      return page.locator(`#${id}`).evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .map((a) => {
            const move = `${(a as CSSTransition).transitionProperty} ${a.effect?.getTiming().duration}`
            a.finish()
            return move
          })
          .sort(),
      )
    }
    await page.mouse.move(...(await point(page, 'pointer', 40)))
    await page.mouse.down()
    // The carrier moves with translate, and the fill grows with scale. No other property moves.
    expect(await moves()).toEqual(['scale 248', 'translate 248'])
    const [x, y] = await point(page, 'pointer', 200)
    await page.mouse.move(x, y, { steps: 5 })
    expect([await moves(), await centers(page, 'pointer')]).toEqual([[], [200]])
    await page.mouse.up()
    await page.keyboard.press('ArrowRight')
    expect(await moves()).toEqual(['scale 186', 'translate 186'])
    // A change by the app moves with spring-control, also after a drag and after a key.
    const [ax, ay] = await point(page, 'app', 192)
    await page.mouse.move(ax, ay)
    await page.mouse.down()
    await page.mouse.move(ax + 80, ay, { steps: 5 })
    await page.mouse.up()
    await page.click('#app button')
    expect(await moves('app')).toEqual(['scale 248', 'translate 248'])
    await page.focus('#app input')
    await page.keyboard.press('ArrowRight')
    expect(await moves('app')).toEqual(['scale 186', 'translate 186'])
    await page.click('#app button')
    expect(await moves('app')).toEqual(['scale 248', 'translate 248'])
    // slider/motion: with steps that the user can feel, a drag goes from step to step with the spring.
    const [sx, sy] = await point(page, 'stepped', 0)
    await page.mouse.move(sx, sy)
    await page.mouse.down()
    await page.mouse.move(sx + 100, sy)
    await page.mouse.move(sx + 104, sy)
    expect(await moves('stepped')).toEqual(['scale 248', 'translate 248'])
  })

  it('slider/motion-reduced: the thumb goes to the value with no movement, and the drag stays', async () => {
    const system = await client.open({ reducedMotion: 'reduce' })
    for (const [page, id] of [[await client.open(), 'reduced'], [system, 'pointer']] as const) {
      const [x, y] = await point(page, id, 40)
      await page.mouse.move(x, y)
      await page.mouse.down()
      expect([await centers(page, id), await filled(page, id)]).toEqual([[40], [0, 40]])
      await page.mouse.move(x + 80, y, { steps: 5 })
      expect([await centers(page, id), await values(page, id)]).toEqual([[120], [150]])
    }
  })

  it('slider/moment: drag-start one time in each drag, and snap at each step that the user can feel', async () => {
    const page = await client.open({ hasTouch: true })
    const moments = () => page.evaluate(() => (window as unknown as { moments: string[] }).moments.splice(0))
    const [x, y] = await point(page, 'pointer', 192)
    await page.mouse.click(x + 100, y)
    await page.mouse.click(x + 100, y)
    expect(await moments()).toEqual([])
    for (const to of [40, 100]) {
      await page.mouse.move(x + 140 - to, y)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 10 })
      await page.mouse.up()
      await still(page, 'pointer')
    }
    expect(await moments()).toEqual(['drag-start', 'drag-start'])
    // A finger sends pointer events and touch events: each step still emits one snap.
    const finger = await page.context().newCDPSession(page)
    const [sx, sy] = await point(page, 'stepped', 0)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) =>
      finger.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x: sx + at, y: sy }] })
    await touch('touchStart', 0)
    for (let move = 20; move <= 200; move += 20) await touch('touchMove', move)
    await touch('touchEnd')
    expect([await values(page, 'stepped'), await moments()]).toEqual([[3], ['drag-start', 'snap', 'snap']])
  })

  it('slider/disabled and slider/target: a disabled slider does not change, and no slider makes the page scroll', async () => {
    const page = await client.open()
    const opacity = (part: string) => style(page, `#disabled [data-part="${part}"]`, 'opacity')
    expect([await opacity('target'), await opacity('value'), await opacity('limits')]).toEqual(['0.4', '0.4', '0.4'])
    expect([await opacity('label'), await opacity('help')]).toEqual(['1', '1'])
    await page.mouse.click(...(await point(page, 'disabled', 40)))
    expect(await values(page, 'disabled')).toEqual([240])
    expect(await style(page, `#disabled ${TARGET}`, 'cursor')).toBe('not-allowed')
    expect(await centers(page, 'edge')).toEqual([400])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1280)
    expect(await box(page, `#near ${TARGET}`)).toMatchObject({ x: 0, width: 1280 })
  })

  it('slider/disabled-focus and slider/form: the thumb keeps the focus while the app saves, and the form gets the value that shows', async () => {
    const page = await client.open()
    /** The value that shows, the value of the form, and the state of the control with the focus. */
    const state = () =>
      page.evaluate(() => {
        const control = document.activeElement as HTMLElement
        const data = new FormData(document.querySelector('#saves form') as HTMLFormElement)
        return [control.closest('#saves') ? control.getAttribute('aria-valuenow') : control.localName, data.getAll('price').join(), control.getAttribute('aria-disabled')]
      })
    const saved = async () => {
      await page.evaluate(() => (window as unknown as { endSave: () => void }).endSave())
      await page.waitForSelector('#saves input[type="range"]:not([aria-disabled])', { state: 'attached' })
    }
    await page.focus('#saves input')
    await page.keyboard.press('ArrowRight')
    expect(await state()).toEqual(['485', '', 'true'])
    await page.keyboard.press('ArrowRight')
    await page.mouse.click(...(await point(page, 'saves', 40)))
    expect(await state()).toEqual(['485', '', 'true'])
    expect(await style(page, `#saves ${TARGET}`, 'opacity')).toBe('0.4')
    await saved()
    // 500 is not a full step from 5: the browser puts its own slider on 495.
    await page.keyboard.press('End')
    await saved()
    expect(await state()).toEqual(['500', '500', null])
    // A press that is shorter than one frame: the app disables the slider before Base UI moves the focus.
    await page.focus('#range input')
    await page.mouse.click(...(await point(page, 'saves', 40)))
    await frame(page)
    expect(await state()).toEqual(['55', '', 'true'])
  })
})
