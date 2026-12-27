// The contrast of a text in a real Chrome, also on a fill that is a gradient or that has more than one layer, and with an opacity.
// axe does not calculate these: it tells only that the result is not complete.
import type { Locator, Page } from 'playwright-core'

/** Each text of an element with its contrast on all the fills below it: the colors and the gradients of its ancestors too. */
const measure = (root: Element, onlyOwn: boolean): [text: string, contrast: number][] => {
  const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
  const over = (under: number[], c: string) => {
    const [r = 0, g = 0, b = 0, a = 1] = parse(c)
    return [r, g, b].map((v, i) => v * a + (under[i] ?? 0) * (1 - a))
  }
  const luminance = (rgb: number[]) => {
    const [r = 0, g = 0, b = 0] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (el: Element) => {
    const chain: CSSStyleDeclaration[] = []
    for (let e: Element | null = el; e; e = e.parentElement) chain.unshift(getComputedStyle(e))
    /** The color at a point of the element: of the text, or next to it. An opacity mixes all the parts of an element with what is below it. */
    const paint = (i: number, under: number[], text: string | null): number[] => {
      const s = chain[i]
      if (!s) return text ? over(under, text) : under
      // The color of an element is below its gradient.
      const fills = [s.backgroundColor, ...(s.backgroundImage.match(/rgba?\([^)]+\)/g) ?? []).slice(0, 1)]
      const inner = paint(i + 1, fills.reduce(over, under), text)
      return inner.map((v, k) => v * Number(s.opacity) + (under[k] ?? 0) * (1 - Number(s.opacity)))
    }
    const [a, b] = [null, getComputedStyle(el).color].map((text) => luminance(paint(0, [0, 0, 0], text))) as [number, number]
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }
  const own = (el: Element) => [...el.childNodes].map((node) => (node.nodeType === 3 ? node.textContent : '')).join('').trim()
  // A text for assistive technology only has a box of 1 px.
  const shows = (el: Element) => own(el) !== '' && el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 1
  return (onlyOwn ? [root] : [root, ...root.querySelectorAll('*')].filter(shows)).map((el) => [own(el), ratio(el)])
}

/** Waits for the changes of color and of opacity of an element. An element around it can also change its opacity. */
const atRest = (control: Locator): Promise<unknown> =>
  control.evaluate((el) => {
    const all = el.getAnimations({ subtree: true })
    for (let e = el.parentElement; e; e = e.parentElement) all.push(...e.getAnimations())
    const ends = all.filter((a) => a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
    return Promise.all(ends.map((a) => a.finished.catch(() => {})))
  })

/** The contrast of the text of an element. */
export async function contrast(page: Page, selector: string): Promise<number> {
  const text = page.locator(selector).first()
  await atRest(text)
  return (await text.evaluate(measure, true))[0]?.[1] ?? 0
}

/** The number of the texts of a control, and each one with a contrast of less than 4.5 to 1, after the changes of color. */
export async function lowTexts(control: Locator): Promise<{ texts: number; low: string[] }> {
  await atRest(control)
  const texts = await control.evaluate(measure, false)
  return { texts: texts.length, low: texts.filter(([, ratio]) => ratio < 4.5).map(([text, ratio]) => `${text} ${ratio.toFixed(2)}`) }
}

/**
 * The contrast of a text on the pixels below it: the lowest one of all its pixels. A shade or a picture is not an ancestor of the text, thus
 * the functions above do not see it.
 */
export async function pixelContrast(page: Page, text: Locator): Promise<number> {
  await text.evaluate((el) => ((el as HTMLElement).style.webkitTextFillColor = 'transparent'))
  const image = await text.screenshot({ animations: 'disabled' })
  await text.evaluate((el) => ((el as HTMLElement).style.webkitTextFillColor = ''))
  const color = await text.evaluate((el) => getComputedStyle(el).color)
  return page.evaluate(
    async ([data, own]) => {
      const luminance = (rgb: number[]) => {
        const [r = 0, g = 0, b = 0] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const picture = new Image()
      picture.src = `data:image/png;base64,${data}`
      await picture.decode()
      const { naturalWidth: width, naturalHeight: height } = picture
      const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')
      if (!context) throw new Error('No 2D context')
      context.drawImage(picture, 0, 0)
      const { data: pixels } = context.getImageData(0, 0, width, height)
      const front = luminance((own.match(/[\d.]+/g) ?? []).map(Number).slice(0, 3))
      let lowest = 21
      for (let i = 0; i < pixels.length; i += 4) {
        const ground = luminance([...pixels.slice(i, i + 3)])
        lowest = Math.min(lowest, (Math.max(front, ground) + 0.05) / (Math.min(front, ground) + 0.05))
      }
      return lowest
    },
    [image.toString('base64'), color] as const,
  )
}
