// How the letters of a text are on the screen, in a real Chrome. In a page with the other direction, a text that has no
// isolation can lose its start or change its sequence. A user can also have a larger text (text/user-size).
import type { Page } from 'playwright-core'

/** Makes the checks with a text size of 200 %. Then the page has its usual text size again, for the next test. */
export async function withLargeText<Result>(page: Page, check: () => Promise<Result>): Promise<Result> {
  const setSize = (size: string) => page.evaluate((value) => void (document.documentElement.style.fontSize = value), size)
  await setSize('200%')
  try {
    return await check()
  } finally {
    await setSize('')
  }
}

/** The first letter of a text is in the box of its element. Thus the ellipsis is at the end of the text. */
export const startShows = (page: Page, selector: string): Promise<boolean> =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!
      const range = document.createRange()
      range.setStart(text, 0)
      range.setEnd(text, 1)
      const [letter, edge] = [range.getBoundingClientRect(), text.parentElement!.getBoundingClientRect()]
      return letter.left >= edge.left - 0.5 && letter.right <= edge.right + 0.5
    })

/** The letters of a left-to-right text, from left to right on each line. In the correct sequence, it is the text itself. */
export const asShown = (page: Page, selector: string): Promise<string> =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const letters: { letter: string; top: number; left: number }[] = []
      const range = document.createRange()
      const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let text = texts.nextNode(); text; text = texts.nextNode()) {
        // A text for assistive technology only is not on the screen.
        if (text.parentElement!.closest('.sr-only')) continue
        ;[...text.textContent!].forEach((letter, i) => {
          range.setStart(text!, i)
          range.setEnd(text!, i + 1)
          const { top, left, width } = range.getBoundingClientRect()
          if (width > 0) letters.push({ letter, top: Math.round(top), left })
        })
      }
      return letters
        .sort((a, b) => a.top - b.top || a.left - b.left)
        .map(({ letter }) => letter)
        .join('')
    })

/** The texts with a line that is not at this side of their box. A text can have a direction that is not the direction of the page. */
export const notAtSide = (page: Page, selector: string, side: 'left' | 'right'): Promise<string[]> =>
  page.locator(selector).evaluateAll(
    (all, edge) =>
      all
        .filter((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          const box = el.getBoundingClientRect()
          const free = new Map<number, number>()
          for (const line of range.getClientRects()) {
            const top = Math.round(line.top)
            free.set(top, Math.min(free.get(top) ?? Infinity, edge === 'left' ? line.left - box.left : box.right - line.right))
          }
          return [...free.values()].some((space) => space > 1)
        })
        .map((el) => el.textContent!),
    side,
  )

/** The words that a line break divides. A word that is longer than the full line is one of them. */
export const dividedWords = (page: Page, selector: string): Promise<string[]> =>
  page.locator(selector).evaluateAll((all) =>
    all.flatMap((el) => {
      const found: string[] = []
      const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let text = texts.nextNode(); text; text = texts.nextNode()) {
        for (const word of text.textContent!.matchAll(/[^\s-]+/g)) {
          const range = document.createRange()
          range.setStart(text, word.index)
          range.setEnd(text, word.index + word[0].length)
          if (new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size > 1) found.push(word[0])
        }
      }
      return found
    }),
  )
