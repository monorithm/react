// The texts that a box cuts, and the texts that go out of their box, in a real Chrome. For the larger text of a user.
import type { Page } from 'playwright-core'

/**
 * Each problem has the component, the part, and the start of the text. An ellipsis is a problem too: an app that wants one
 * says so in its contract, and its test does not use this function.
 */
export const misfits = (page: Page, root = 'body'): Promise<string[]> =>
  page.locator(root).evaluate((top) => {
    const found = new Set<string>()
    const nameOf = (e: Element) => {
      const part = e.closest<HTMLElement>('[data-part]')
      const component = e.closest<HTMLElement>('[data-mono]')
      return [component?.dataset.mono ?? 'page', part && component?.contains(part) ? part.dataset.part : ''].filter(Boolean).join('/')
    }
    const hidden = (e: Element) => {
      for (let x: Element | null = e; x; x = x.parentElement) if (x instanceof HTMLElement && x.offsetWidth <= 1 && getComputedStyle(x).clipPath !== 'none') return true
      return !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    }
    const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const e = node.parentElement
      if (!e || !node.nodeValue?.trim() || ['SCRIPT', 'STYLE', 'OPTION'].includes(e.tagName) || hidden(e)) continue
      const text = node.nodeValue.trim().slice(0, 24)
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) {
        // The letters are smaller than the line box of the font: 15 % at the top and at the bottom is free space.
        const [above, below] = [r.top + r.height * 0.15, r.bottom - r.height * 0.15]
        for (let x: Element | null = e; x && x !== top.parentElement; x = x.parentElement) {
          const s = getComputedStyle(x)
          const b = x.getBoundingClientRect()
          if (s.display === 'inline' || s.display === 'contents') continue
          if (/auto|scroll/.test(s.overflowX + s.overflowY)) break
          const cuts = s.overflowY !== 'visible'
          const isBox = cuts || s.borderTopWidth !== '0px' || s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.boxShadow !== 'none'
          if (isBox && (below > b.bottom + 1 || above < b.top - 1 || r.right > b.right + 1.5 || r.left < b.left - 1.5)) {
            found.add(`${cuts ? 'cut' : 'out of its box'}: ${nameOf(x)} "${text}"`)
            break
          }
          if (s.position === 'fixed' || s.position === 'absolute') break
        }
      }
      if (getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) found.add(`ellipsis: ${nameOf(e)} "${text}"`)
    }
    // The value of a field: the height of its line must be in its box.
    for (const e of top.querySelectorAll('input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=hidden]), select')) {
      if (!hidden(e) && Number.parseFloat(getComputedStyle(e).fontSize) * 1.15 > e.clientHeight + 1) found.add(`cut: ${nameOf(e)}, the value of the field`)
    }
    return [...found].sort()
  })
