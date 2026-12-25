/// <reference types="vite/client" />
// The tests of the playground: each page loads, has a title and a group, and renders with no error. No element of a page
// leaves its scroll box (see test/scroll-boxes.ts), and each control with only an icon has a tip (see test/icon-tips.ts).
import { render } from '@testing-library/react'
import { iconsWithNoTip } from '@monorithm/react/test/icon-tips'
import { looseElements } from '@monorithm/react/test/scroll-boxes'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadPages, pageIds } from './pages'
import { apply } from './settings'

describe('the playground', () => {
  let pages: Awaited<ReturnType<typeof loadPages>>
  // The load imports each component of the package. It has its own limit: on a busy computer, it takes more time than a page.
  beforeAll(async () => {
    pages = await loadPages()
  }, 60_000)

  it.each(pageIds)('the page %s loads and renders', (id) => {
    const page = pages.find((p) => p.id === id)
    expect(page?.error).toBeUndefined()
    const Sample = page?.module?.default
    if (!Sample) throw new Error('The page has no component')
    const { container } = render(<Sample />)
    expect(container.childElementCount).toBeGreaterThan(0)
    expect(looseElements(document.body)).toEqual([])
    expect(iconsWithNoTip(document.body)).toEqual([])
  })

  it('the settings go on the root element; the value system removes the attribute', () => {
    const root = document.createElement('html')
    apply(root, { theme: 'light', density: 'touch', dir: 'rtl', motion: 'reduced' })
    expect([root.dir, root.dataset.theme, root.dataset.density, root.dataset.motion]).toEqual(['rtl', 'light', 'touch', 'reduced'])
    apply(root, { theme: 'system', density: 'system', dir: 'ltr', motion: 'system' })
    expect(root.getAttributeNames()).toEqual(['dir'])
  })
})
