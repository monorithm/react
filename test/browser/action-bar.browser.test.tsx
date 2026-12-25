// @vitest-environment node
// The browser test of the Action bar: the real CSS in a real Chrome. Each test name starts with the id of a clause of
// the contract. The bar has no motion, thus there is no test of the reduced motion.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

let client: Client
const wide = 'style="width:600px"'

beforeAll(async () => {
  client = await openClient(
    {
      auto: `data-density="pointer"`,
      row: `data-density="pointer" ${wide}`,
      rtl: `data-density="pointer" dir="rtl" ${wide}`,
      stack: `data-density="touch" style="width:320px"`,
      narrow: `data-density="pointer" style="width:240px"`,
      bottom: `data-density="pointer" data-theme="dark" style="width:320px;height:200px;overflow:auto"`,
      light: `data-density="pointer" data-theme="light" style="width:320px;height:200px;overflow:auto"`,
    },
    `
import { ActionBar } from '@monorithm/react/components/action-bar/action-bar'
import { Button } from '@monorithm/react/components/button/button'
const one = (props) => <ActionBar secondary={<Button variant="ghost">Cancel</Button>} primary={<Button variant="primary">Save</Button>} start="Saved" {...props} />
const long = one({ layout: 'row', start: undefined, secondary: <Button variant="ghost">Go back to the list</Button>, primary: <Button variant="primary">Save the account</Button> })
const page = <><div style={{ height: 600 }}>Content</div>{one({ placement: 'bottom', layout: 'row' })}</>
const cells = { auto: one(), row: one({ layout: 'row' }), rtl: one({ layout: 'row' }), stack: one({ layout: 'stack' }), narrow: long, bottom: page, light: page }
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const BAR = '[data-mono="action-bar"]'
const parts = async (page: Page, id: string) => ({
  bar: await box(page, `#${id} ${BAR}`),
  start: await box(page, `#${id} [data-part="start"]`),
  cancel: await box(page, `#${id} [data-variant="ghost"]`),
  save: await box(page, `#${id} [data-variant="primary"]`),
})

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('ActionBar in Chrome', () => {
  it('action-bar/row and action-bar/start: at the end side, with the primary action last and a gap of 8 px', async () => {
    const p = await parts(await client.open(), 'auto')
    expect(p.save.x + p.save.width).toBeCloseTo(p.bar.x + p.bar.width, 0)
    expect(p.save.x - (p.cancel.x + p.cancel.width)).toBeCloseTo(8, 0)
    expect(p.start.x).toBeCloseTo(p.bar.x, 0)
    expect(p.save.height).toBe(32)
  })

  it('action-bar/direction: in right-to-left, the primary action is the leftmost action', async () => {
    const p = await parts(await client.open(), 'rtl')
    expect(p.save.x).toBeCloseTo(p.bar.x, 0)
    expect(p.cancel.x - (p.save.x + p.save.width)).toBeCloseTo(8, 0)
    expect(p.start.x + p.start.width).toBeCloseTo(p.bar.x + p.bar.width, 0)
  })

  it('action-bar/stack: at 390 px, one column at the full width, the primary action at the top, a gap of 12 px', async () => {
    const page = await client.open({ width: 390, height: 800 })
    const p = await parts(page, 'auto')
    expect([p.save.width, p.cancel.width]).toEqual([p.bar.width, p.bar.width])
    expect(p.cancel.y - (p.save.y + p.save.height)).toBeCloseTo(12, 0)
    expect(p.start.y).toBeGreaterThan(p.cancel.y)
    expect(p.save.height).toBe(40)
  })

  it('action-bar/container and action-bar/density: a row stays a row at 390 px, and a column has 52 px for touch', async () => {
    const small = await parts(await client.open({ width: 390, height: 800 }), 'row')
    expect(small.save.y).toBe(small.cancel.y)
    const p = await parts(await client.open(), 'stack')
    expect([p.save.height, p.cancel.height, p.save.width]).toEqual([52, 52, 320])
  })

  it('action-bar/wrap: actions that do not fit go to a second row at the end side', async () => {
    const page = await client.open()
    const bar = await box(page, `#narrow ${BAR}`)
    const back = await box(page, '#narrow [data-variant="ghost"]')
    const save = await box(page, '#narrow [data-variant="primary"]')
    expect(save.y).toBeGreaterThan(back.y)
    expect(save.x + save.width).toBeCloseTo(bar.x + bar.width, 0)
    expect(back.x + back.width).toBeLessThanOrEqual(bar.x + bar.width + 1)
  })

  it('action-bar/bottom: the bar stays at the bottom edge, with the fill and the line of the two themes', async () => {
    const page = await client.open()
    for (const [id, fill, line] of [['bottom', 'rgb(20, 20, 20)', 'rgb(37, 37, 37)'], ['light', 'rgb(255, 255, 255)', 'rgb(235, 235, 235)']] as const) {
      const cell = await box(page, `#${id}`)
      const bar = await box(page, `#${id} ${BAR}`)
      expect(bar.y + bar.height).toBeCloseTo(cell.y + cell.height, 0)
      expect(await style(page, `#${id} ${BAR}`, 'background-color')).toBe(fill)
      expect(await style(page, `#${id} ${BAR}`, 'border-top-color')).toBe(line)
      expect([await style(page, `#${id} ${BAR}`, 'border-top-width'), await style(page, `#${id} ${BAR}`, 'padding')]).toEqual(['1px', '16px'])
    }
  })

  it('action-bar/order: the keyboard focus shows the ring on each action', async () => {
    const page = await client.open()
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Cancel')
    expect(await style(page, '#auto [data-variant="ghost"]', 'outline-width')).toBe('2px')
  })
})
