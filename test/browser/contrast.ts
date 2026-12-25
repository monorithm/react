// The contrast of a text in a real Chrome, also on a fill that is a gradient or that has more than one layer. axe does not
// calculate these: it tells only that the result is not complete.
import type { Page } from 'playwright-core'

/** The contrast of the text of an element on all the fills below it: the colors and the gradients of its ancestors too. */
export const contrast = (page: Page, selector: string): Promise<number> =>
  page.locator(selector).first().evaluate((el) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
    const over = (under: number[], c: string) => {
      const [r = 0, g = 0, b = 0, a = 1] = parse(c)
      return [r, g, b].map((v, i) => v * a + (under[i] ?? 0) * (1 - a))
    }
    const luminance = (rgb: number[]) => {
      const [r = 0, g = 0, b = 0] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const fills: string[] = []
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e)
      // The color of an element is below its gradient.
      fills.unshift(s.backgroundColor, ...(s.backgroundImage.match(/rgba?\([^)]+\)/g) ?? []).slice(0, 1))
    }
    const fill = fills.reduce(over, [0, 0, 0])
    const [a, b] = [luminance(fill), luminance(over(fill, getComputedStyle(el).color))]
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  })
