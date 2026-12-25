// @vitest-environment node
// The browser test of the Popover: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, style } from './harness'
import { forceColors, styles } from './navigation'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(100, 100),
      touch: at(300, 100, 'data-density="touch"'),
      light: at(500, 100, 'data-density="pointer" data-theme="light"'),
      rtl: at(700, 100, 'data-density="pointer" dir="rtl"'),
      large: at(900, 100),
      bottom: at(100, 680),
      reduced: at(300, 300, 'data-density="pointer" data-motion="reduced"'),
      side: at(500, 300),
      sheet: at(700, 300),
      auto: at(100, 500),
      tip: at(300, 500),
      avatar: at(500, 500),
    },
    `
import { AvatarButton } from '@monorithm/react/components/avatar/avatar.button'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet/bottom-sheet'
import { Tooltip } from '@monorithm/react/components/tooltip/tooltip'
import { Popover } from '@monorithm/react/components/popover/popover'
import { Button } from '@monorithm/react/components/button/button'
const one = (props) => <><Popover trigger={<Button variant="outline">Share</Button>} title="Share the list" description="Each person with the link can see it." {...props}>
  <input aria-label="Link" defaultValue="example.com/list" /><Button>Copy</Button></Popover><button type="button" className="after">After</button></>
const inSheet = (layout) => <BottomSheet layout={layout} trigger={<Button>Filters</Button>} title="Filters">{one({ container: 'popover' })}</BottomSheet>
const address = 'https://example.com/lists/7f3c9a1e5b2d4f6a8c0e1b3d5f7a9c2e4b6d8f0a7f3c9a1e5b2d'
const cells = {
  pointer: one(), touch: one(), light: one(), rtl: one(), large: one({ size: 'lg', description: address }), bottom: one(), reduced: one(),
  side: inSheet('side'), sheet: inSheet('bottom'), auto: inSheet(),
  tip: one({ trigger: <Tooltip label="A link"><Button variant="outline">Share</Button></Tooltip> }), avatar: one({ trigger: <AvatarButton name="Sam Lee" label="Your account" /> }),
}
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const POPUP = '[data-mono="popover"] [data-part="surface"]'
async function show(page: Page, id: string) {
  await page.click(`#${id} button`)
  await page.waitForSelector(POPUP)
  await page.waitForFunction((s) => document.querySelector(s)?.matches(':not([data-starting-style])') && document.querySelector(s)?.getAnimations().length === 0, POPUP)
}

// Each test has its own page. Thus the tests run at the same time.
describe.concurrent('Popover in Chrome', () => {
  it('popover/position and popover/width: 4 px below the start edge of the trigger, or above it with no space below, 300 px wide', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    const popup = await box(page, POPUP)
    const trigger = await box(page, '#pointer button')
    expect(popup.y - (trigger.y + trigger.height)).toBeCloseTo(4, 0)
    expect(popup.x).toBeCloseTo(trigger.x, 0)
    expect(popup.width).toBe(300)
    const other = await client.open()
    await show(other, 'bottom')
    const above = await box(other, POPUP)
    expect((await box(other, '#bottom button')).y - (above.y + above.height)).toBeCloseTo(4, 0)
  })

  it('popover/position and popover/trigger-hidden: a phone turns: the page keeps its width, and the full popover is in the window', async ({ expect }) => {
    const phones = ['the trigger stays', 'the page hides the trigger'].map(async (kind) => {
      const phone = await client.open({ width: 844, height: 390, isMobile: true, hasTouch: true })
      await phone.evaluate(() => {
        document.head.insertAdjacentHTML('beforeend', '<meta name="viewport" content="width=device-width, initial-scale=1">')
        for (const cell of document.querySelectorAll('body > div:not(#pointer)')) cell.remove()
        Object.assign((document.querySelector('#pointer') as HTMLElement).style, { left: 'auto', right: '16px', top: '40px' })
      })
      await show(phone, 'pointer')
      if (kind === 'the page hides the trigger') await phone.addStyleTag({ content: '@media (width < 768px) { #pointer { display: none } }' })
      await phone.setViewportSize({ width: 390, height: 844 })
      const place = async () => {
        const popup = await box(phone, POPUP)
        return [...(await phone.evaluate(() => [innerWidth, visualViewport?.scale])), popup.x >= 0, popup.x + popup.width <= 390, popup.y >= 0]
      }
      await expect.poll(place, { message: kind }).toEqual([390, 1, true, true, true])
      await phone.waitForTimeout(400)
      expect(await place(), kind).toEqual([390, 1, true, true, true])
    })
    await Promise.all(phones)
  })

  it('popover/width: the large size is 400 px wide, a long address has more lines, and the popover stays inside the window', async () => {
    const page = await client.open()
    await show(page, 'large')
    const popup = await box(page, POPUP)
    expect(popup.width).toBe(400)
    expect(popup.x + popup.width).toBeLessThanOrEqual(1280)
    expect(await page.locator(POPUP).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })

  it('popover/direction: in right-to-left, the popover aligns with the right edge of the trigger', async () => {
    const page = await client.open()
    await show(page, 'rtl')
    const popup = await box(page, POPUP)
    const trigger = await box(page, '#rtl button')
    expect(popup.x + popup.width).toBeCloseTo(trigger.x + trigger.width, 0)
  })

  it('popover/look and popover/forced-colors: the padding, the gap, the radius, the colors of the two themes, and the edge', async () => {
    const page = await client.open()
    await show(page, 'pointer')
    expect([await style(page, POPUP, 'padding'), await style(page, POPUP, 'row-gap'), await style(page, POPUP, 'border-radius')]).toEqual(['16px', '12px', '12px'])
    expect(await style(page, POPUP, 'background-color')).toBe('rgb(30, 30, 30)')
    expect(await style(page, `${POPUP} [data-part="title"]`, 'color')).toBe('rgb(245, 245, 245)')
    expect(await style(page, `${POPUP} [data-part="description"]`, 'color')).toBe('rgb(158, 158, 158)')
    await page.keyboard.press('Escape')
    await page.waitForSelector(POPUP, { state: 'detached' })
    await show(page, 'light')
    expect(await style(page, POPUP, 'background-color')).toBe('rgb(255, 255, 255)')
    expect(await style(page, `${POPUP} [data-part="title"]`, 'color')).toBe('rgb(10, 10, 10)')
    // The browser removes the shadow. The edge does not show with other colors.
    const edge = () => styles(page, [POPUP, 'outline-style'], [POPUP, 'outline-width'], [POPUP, 'outline-color'])
    expect((await edge())[0]).toBe('none')
    const { CanvasText } = await forceColors(page)
    expect(await edge()).toEqual(['solid', '1px', CanvasText])
  })

  it('popover/density: the title is 14 px for pointer and 16 px for touch, and the description is 12 px and 13 px', async () => {
    const sizes = await Promise.all(
      ['pointer', 'touch'].map(async (id) => {
        const page = await client.open()
        await show(page, id)
        return [await style(page, `${POPUP} [data-part="title"]`, 'font-size'), await style(page, `${POPUP} [data-part="description"]`, 'font-size')]
      }),
    )
    expect(sizes).toEqual([['14px', '12px'], ['16px', '13px']])
  })

  it('popover/keyboard and popover/tab: the focus goes through the controls, then to the control after the trigger', async () => {
    const page = await client.open()
    await page.focus('#pointer button')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Link')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Copy')
    expect(await style(page, `${POPUP} button`, 'outline-width')).toBe('2px')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.className)).toBe('after')
  })

  it('popover/trigger-look: the open trigger keeps the hover fill', async () => {
    const page = await client.open()
    await page.hover('#pointer button')
    await page.waitForTimeout(250)
    const hover = await style(page, '#pointer button', 'background-color')
    await show(page, 'pointer')
    await page.mouse.move(0, 700)
    await page.waitForTimeout(250)
    expect(await style(page, '#pointer button', 'background-color')).toBe(hover)
    expect(hover).not.toBe('rgba(0, 0, 0, 0)')
    // The border of an Avatar button is its hover look.
    const other = await client.open()
    const border = () => style(other, '#avatar button', 'border-top-color')
    const rest = await border()
    await other.hover('#avatar button')
    await other.waitForTimeout(250)
    const strong = await border()
    await show(other, 'avatar')
    await other.mouse.move(0, 700)
    await other.waitForTimeout(250)
    expect([await border(), strong === rest]).toEqual([strong, false])
    // When only the tip of the trigger shows, the trigger has its look at rest.
    await other.keyboard.press('Escape')
    await other.focus('#tip button')
    // Only a key that moves the focus shows the tip (tooltip/focus).
    await other.keyboard.press('Shift+Tab')
    await other.keyboard.press('Tab')
    await other.waitForSelector('[role="tooltip"]')
    await other.waitForTimeout(250)
    expect(await style(other, '#tip button', 'background-color')).toBe('rgba(0, 0, 0, 0)')
  })

  it('popover/motion and popover/motion-reduced: the start of the entrance, with and without motion', async () => {
    const start = (page: Page) =>
      page.locator(POPUP).evaluate((el) => {
        const duration = getComputedStyle(el).transitionDuration
        el.style.transition = 'none'
        el.setAttribute('data-starting-style', '')
        const css = getComputedStyle(el)
        return [css.scale, css.translate, css.opacity, duration]
      })
    const page = await client.open()
    await show(page, 'pointer')
    expect(await start(page)).toEqual(['0.98', '0px -4px', '0', '0.15s'])
    const reduced = await client.open()
    await show(reduced, 'reduced')
    expect(await start(reduced)).toEqual(['1', '0px', '0', '0.15s'])
  })

  it('popover/layer: a popover that opens from a bottom sheet is above the sheet, in its two layouts and after a change of the window', async () => {
    const tops = await Promise.all(
      ['side', 'sheet', 'auto'].map(async (id) => {
        const page = await client.open()
        await page.click(`#${id} button`)
        await page.waitForSelector('[data-mono="bottom-sheet"]')
        await page.waitForTimeout(500)
        await page.click('[data-mono="bottom-sheet"] [data-part="content"] button')
        await page.waitForSelector(POPUP)
        await page.waitForFunction((s) => document.querySelector(s)?.matches(':not([data-starting-style])') && document.querySelector(s)?.getAnimations().length === 0, POPUP)
        // The side sheet becomes a modal sheet.
        if (id === 'auto') await page.setViewportSize({ width: 600, height: 720 })
        await page.waitForTimeout(500)
        const popup = await box(page, POPUP)
        // The element that gets a press at the center of the popover.
        return page.evaluate(([x, y]) => document.elementFromPoint(x as number, y as number)?.closest('[data-mono]')?.getAttribute('data-mono'), [popup.x + popup.width / 2, popup.y + 8])
      }),
    )
    expect(tops).toEqual(['popover', 'popover', 'popover'])
  })

  it('popover/phone and popover/trigger-hidden: a change of the window keeps the open popover, the typed text, the focus, and the place', async () => {
    const page = await client.open({ width: 844, height: 390 })
    await page.click('#pointer button')
    await page.fill('[role="dialog"] input', 'hello')
    // The end of the entrance: the popover grows from 98 % of its size.
    await page.waitForFunction((popup) => document.querySelector(popup)?.matches(':not([data-starting-style])') && document.querySelector(popup)?.getAnimations().length === 0, POPUP)
    const place = await box(page, POPUP)
    // The new header does not have the trigger.
    await page.evaluate(() => document.querySelector<HTMLElement>('#pointer')?.style.setProperty('display', 'none'))
    await page.setViewportSize({ width: 420, height: 844 })
    await page.waitForTimeout(400)
    expect(await page.locator('[role="dialog"] input').inputValue()).toBe('hello')
    expect(await box(page, POPUP)).toEqual(place)
    await page.evaluate(() => document.querySelector<HTMLElement>('#pointer')?.style.removeProperty('display'))
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Link')
    // The next opening uses the container of the new window. The trigger gets the focus back.
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Share')
    await page.keyboard.press('Enter')
    await page.waitForSelector('[data-mono="bottom-sheet"]')
  })

  it('popover/phone: at 390 px, the task is in a sheet at the bottom edge with the full width', async () => {
    const page = await client.open({ width: 390, height: 800 })
    await page.click('#pointer button')
    await page.waitForSelector('[role="dialog"]')
    await page.waitForTimeout(500)
    const sheet = await box(page, '[role="dialog"]')
    expect(sheet.width).toBe(390)
    expect(sheet.y + sheet.height).toBeGreaterThanOrEqual(799)
    expect(await page.locator('[role="dialog"] input').isVisible()).toBe(true)
  })
})
