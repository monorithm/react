// @vitest-environment node
// The browser test of the Tooltip: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(200, 100),
      touch: at(200, 200, 'data-density="touch"'),
      light: at(200, 300, 'data-density="pointer" data-theme="light"'),
      rtl: at(400, 300, 'data-density="pointer" dir="rtl"'),
      long: at(600, 300),
      top: at(400, 0),
      edge: at(1240, 300),
      reduced: at(800, 300, 'data-density="pointer" data-motion="reduced"'),
      side: at(500, 500),
      sheet: at(700, 500),
    },
    `
import { BottomSheet } from '@monorithm/react/components/bottom-sheet/bottom-sheet'
import { Tooltip } from '@monorithm/react/components/tooltip/tooltip'
import { Button } from '@monorithm/react/components/button/button'
import { IconButton } from '@monorithm/react/components/icon-button/icon-button'
import { IconSidebar } from '@monorithm/react/icons'
const one = (label, keys) => <Tooltip label={label} keys={keys}><IconButton label="Sidebar" icon={<IconSidebar />} /></Tooltip>
const text = 'Toggle the sidebar'
const inSheet = (layout) => <BottomSheet layout={layout} trigger={<Button>Filters</Button>} title="Filters"><div style={{ paddingTop: 60 }}>{one(text)}</div></BottomSheet>
const cells = {
  pointer: one(text, 'Ctrl B'), touch: one(text, 'Ctrl B'), light: one(text, 'Ctrl B'), rtl: one(text, 'Ctrl B'),
  long: one('The value of the last 7 days, projected to the end of the month from the values of the last 90 days'),
  top: one(text), edge: one('Show the full list of items'), reduced: one(text), side: inSheet('side'), sheet: inSheet('bottom'),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const TIP = '[role="tooltip"]'
/** Shows the tip of one cell with the mouse, and waits for the end of its entrance. */
async function show(page: Page, id: string) {
  await page.hover(`#${id} button`)
  await page.waitForSelector(TIP)
  await page.waitForFunction((s) => document.querySelector(s)?.matches(':not([data-starting-style])') && document.querySelector(s)?.getAnimations().length === 0, TIP)
}

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Tooltip in Chrome', () => {
  it('tooltip/delay: the tip shows after approximately 500 ms of hover', async () => {
    const page = await client.open()
    await page.hover('#pointer button')
    await page.waitForTimeout(300)
    expect(await page.locator(TIP).count()).toBe(0)
    await page.waitForSelector(TIP, { timeout: 1000 })
  })

  it('tooltip/stay: the tip stays when the pointer moves onto it, and goes away when the pointer goes out', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    const tip = await box(page, TIP)
    await page.mouse.move(tip.x + tip.width / 2, tip.y + tip.height / 2, { steps: 8 })
    await page.waitForTimeout(300)
    expect(await page.locator(TIP).count()).toBe(1)
    await page.mouse.move(tip.x + tip.width / 2, 700, { steps: 4 })
    await page.waitForFunction((s) => !document.querySelector(s), TIP)
  })

  it('tooltip/position: 6 px above the trigger, at its center', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    const tip = await box(page, TIP)
    const trigger = await box(page, '#pointer button')
    expect(trigger.y - (tip.y + tip.height)).toBeCloseTo(6, 0)
    expect(Math.abs(tip.x + tip.width / 2 - (trigger.x + trigger.width / 2))).toBeLessThanOrEqual(1)
  })

  it('tooltip/position: with no space above, the tip goes below, and it stays inside the window', async () => {
    const page = await client.open()
    await show(page, 'top')
    const trigger = await box(page, '#top button')
    expect((await box(page, TIP)).y - (trigger.y + trigger.height)).toBeCloseTo(6, 0)
    await page.mouse.move(0, 700)
    await page.waitForFunction((s) => !document.querySelector(s), TIP)
    await show(page, 'edge')
    const tip = await box(page, TIP)
    expect(tip.x + tip.width).toBeLessThanOrEqual(1280)
  })

  it('tooltip/layer and tooltip/escape: a tip that opens from a bottom sheet is above the sheet, and Escape hides only the tip', async () => {
    const tops = await Promise.all(
      ['side', 'sheet'].map(async (id) => {
        const page = await client.open()
        await page.click(`#${id} button`)
        await page.waitForSelector('[data-mono="bottom-sheet"]')
        await page.waitForTimeout(500)
        await page.hover('[data-mono="bottom-sheet"] [data-part="content"] button')
        await page.waitForSelector(TIP)
        await page.waitForFunction((s) => document.querySelector(s)?.matches(':not([data-starting-style])') && document.querySelector(s)?.getAnimations().length === 0, TIP)
        const tip = await box(page, TIP)
        const top = await page.evaluate(([x, y]) => document.elementFromPoint(x as number, y as number)?.closest('[data-mono]')?.getAttribute('data-mono'), [tip.x + tip.width / 2, tip.y + tip.height / 2])
        // The focus is on the sheet. The tip does not come again while the pointer moves on its trigger.
        await page.keyboard.press('Escape')
        await page.waitForFunction((s) => !document.querySelector(s), TIP)
        const trigger = await box(page, '[data-mono="bottom-sheet"] [data-part="content"] button')
        await page.mouse.move(trigger.x + 6, trigger.y + 6, { steps: 4 })
        await page.waitForTimeout(800)
        return [top, await page.locator(TIP).count(), await page.locator('[role="dialog"]').count()]
      }),
    )
    expect(tops).toEqual([['tooltip', 0, 1], ['tooltip', 0, 1]])
  })

  it('tooltip/look and tooltip/density: the padding, the radius, and the text size of the two densities', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    expect(await style(page, TIP, 'padding')).toBe('5px 8px')
    expect(await style(page, TIP, 'border-radius')).toBe('6px')
    expect(await style(page, TIP, 'font-size')).toBe('12px')
    await page.mouse.move(0, 700)
    await page.waitForFunction((s) => !document.querySelector(s), TIP)
    await show(page, 'touch')
    expect(await style(page, TIP, 'font-size')).toBe('13px')
  })

  it('tooltip/look: the fill and the text have the inverse colors of the two themes', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    expect([await style(page, TIP, 'background-color'), await style(page, TIP, 'color')]).toEqual(['rgb(245, 245, 245)', 'rgb(24, 24, 24)'])
    await page.mouse.move(0, 700)
    await page.waitForFunction((s) => !document.querySelector(s), TIP)
    await show(page, 'light')
    expect([await style(page, TIP, 'background-color'), await style(page, TIP, 'color')]).toEqual(['rgb(10, 10, 10)', 'rgb(250, 250, 250)'])
  })

  it('tooltip/keys and tooltip/direction: the key is 8 px from the label, at the left in right-to-left', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    let label = await box(page, `${TIP} [data-part="label"]`)
    let keys = await box(page, `${TIP} [data-part="keys"]`)
    expect(keys.x - (label.x + label.width)).toBeCloseTo(8, 0)
    await page.mouse.move(0, 700)
    await page.waitForFunction((s) => !document.querySelector(s), TIP)
    await show(page, 'rtl')
    label = await box(page, `${TIP} [data-part="label"]`)
    keys = await box(page, `${TIP} [data-part="keys"]`)
    expect(label.x - (keys.x + keys.width)).toBeCloseTo(8, 0)
  })

  it('tooltip/wrap: a short text is on one line, and a long text goes to more lines in 280 px', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    expect((await box(page, TIP)).height).toBeCloseTo(25, 0)
    await page.mouse.move(0, 700)
    await page.waitForFunction((s) => !document.querySelector(s), TIP)
    await show(page, 'long')
    const tip = await box(page, TIP)
    expect(tip.width).toBeLessThanOrEqual(280)
    expect(tip.height).toBeGreaterThan(38)
  })

  it('tooltip/focus: Tab shows the tip, and the trigger has the focus ring', async () => {
    const page = await client.open()
    await page.focus('#pointer button')
    await page.keyboard.press('Shift+Tab')
    // The page measures the time: the clock of the test is late on a computer with much other work.
    await page.evaluate(() => {
      let start = 0
      document.addEventListener('focusin', () => (start = performance.now()))
      new MutationObserver(() => {
        if (document.querySelector('[role="tooltip"]')) document.body.dataset.wait ??= String(performance.now() - start)
      }).observe(document.body, { childList: true, subtree: true })
    })
    await page.keyboard.press('Tab')
    await page.waitForSelector(TIP)
    expect(Number(await page.getAttribute('body', 'data-wait'))).toBeLessThan(250)
    expect(await style(page, '#pointer button', 'outline-width')).toBe('2px')
  })

  it('tooltip/motion: in for 150 ms, out for 100 ms, from 4 px nearer to the trigger at scale 0.98', async () => {
    const page = await client.open()
    // The first style of the tip. If the browser calculates a different style before it, the tip shows with no fade.
    await page.evaluate((s) => {
      new MutationObserver((_, observer) => {
        const tip = document.querySelector(s)
        if (!tip) return
        observer.disconnect()
        const { opacity, scale, translate } = getComputedStyle(tip)
        Object.assign(window, { first: [opacity, scale, translate] })
      }).observe(document.body, { childList: true, subtree: true })
    }, TIP)
    await show(page, 'pointer')
    expect(await page.evaluate(() => (window as { first?: string[] }).first)).toEqual(['0', '0.98', '0px 4px'])
    expect(await style(page, TIP, 'opacity')).toBe('1')
    expect(await style(page, TIP, 'transition-duration')).toBe('0.15s')
    expect(await style(page, TIP, 'transition-property')).toBe('opacity, scale, translate')
    const start = await page.locator(TIP).evaluate((el) => {
      el.style.transition = 'none'
      el.setAttribute('data-starting-style', '')
      const css = getComputedStyle(el)
      const value = [css.scale, css.translate, css.opacity]
      el.removeAttribute('data-starting-style')
      const press = css.pointerEvents
      el.setAttribute('data-ending-style', '')
      el.style.transition = ''
      return [...value, getComputedStyle(el).transitionDuration, press, getComputedStyle(el).pointerEvents]
    })
    // During its exit, the tip takes no press: a fast press is for the control below it.
    expect(start).toEqual(['0.98', '0px 4px', '0', '0.1s', 'auto', 'none'])
  })

  it('tooltip/motion-reduced: no move and no scale', async () => {
    const page = await client.open()
    await show(page, 'reduced')
    const start = await page.locator(TIP).evaluate((el) => {
      el.style.transition = 'none'
      el.setAttribute('data-starting-style', '')
      const css = getComputedStyle(el)
      return [css.scale, css.translate, css.opacity]
    })
    expect(start).toEqual(['1', '0px', '0'])
  })
})
