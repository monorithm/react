// The browser checks of the Sidebar and of the Navigation rail: a list that is higher than its bar, and the system colors of a
// forced palette.
import type { Page } from 'playwright-core'
import { expect } from 'vitest'
import type { Client } from './bundle'
import { style } from './harness'

/**
 * A list that is higher than its bar scrolls, and the page does not. A list that fits lets the page scroll. The page of the
 * test must be higher than the window.
 */
export async function expectOwnScroll({ open }: Client, high: string, fits: string): Promise<void> {
  const page = await open()
  const bar = page.locator(high)
  const [links, end] = await bar.evaluate((el) => [el.querySelectorAll('a').length, el.scrollHeight - el.clientHeight])
  expect(end).toBeGreaterThan(0)
  // The scroll shows the full focus ring of each destination: 2 px, and 2 px from the row.
  await bar.locator('a').first().focus()
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 1; i < links; i++) {
      await page.keyboard.press(key)
      const free = await bar.evaluate((el) => {
        const [area, link] = [el.getBoundingClientRect(), document.activeElement!.getBoundingClientRect()]
        return Math.min(link.top - area.top, area.bottom - link.bottom)
      })
      expect(free, `the space of the ring after ${key} ${i}`).toBeGreaterThanOrEqual(4)
    }
  }
  await bar.evaluate((el) => {
    el.scrollTop = 0
    el.scrollIntoView({ block: 'center' })
  })
  await bar.hover()
  const start = await page.evaluate(() => scrollY)
  const wheel = async () => {
    await page.mouse.wheel(0, 100)
    return [await page.evaluate(() => scrollY), await bar.evaluate((el) => el.scrollTop)]
  }
  await expect.poll(wheel).toEqual([start, end])
  for (let i = 0; i < 5; i++) expect(await wheel()).toEqual([start, end])

  const other = await open()
  await other.locator(fits).hover()
  await other.mouse.wheel(0, 100)
  await expect.poll(() => other.evaluate(() => scrollY)).toBe(100)
}

/** Sets a forced palette, and gives the values of its system colors. */
export async function forceColors(page: Page): Promise<Record<'Highlight' | 'HighlightText' | 'LinkText' | 'CanvasText' | 'ButtonText' | 'GrayText', string>> {
  await page.emulateMedia({ forcedColors: 'active' })
  return page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'))
    const value = (color: string) => {
      probe.style.color = color
      return getComputedStyle(probe).color
    }
    const colors = { Highlight: value('Highlight'), HighlightText: value('HighlightText'), LinkText: value('LinkText'), CanvasText: value('CanvasText'), ButtonText: value('ButtonText'), GrayText: value('GrayText') }
    probe.remove()
    return colors
  })
}

/** The styles of the elements, in the sequence of the arguments: `[selector, property]`. */
export const styles = (page: Page, ...pairs: (readonly [string, string])[]): Promise<string[]> => Promise.all(pairs.map(([selector, name]) => style(page, selector, name)))
