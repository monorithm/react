// The tests of the icons: the props of each icon, the drawing for right-to-left, and the names.
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { violations } from '../../test/axe'
import { iconGrid } from './grid'
import * as icons from './index'

const all = Object.entries(icons)
const svg = (c: HTMLElement): SVGSVGElement => c.querySelector('svg') as SVGSVGElement

describe('the icons', () => {
  it('each icon has a name in PascalCase that agrees with the name of its drawing', () => {
    expect(all.length).toBeGreaterThanOrEqual(142)
    for (const [name, Icon] of all) {
      const { container, unmount } = render(<Icon />)
      const words = (svg(container).dataset.icon as string).split('-').map((w) => w[0]?.toUpperCase() + w.slice(1))
      expect(name).toBe(`Icon${words.join('')}`)
      unmount()
    }
  })

  it('an icon is 1em, has the color of the text, and has the grid and the stroke of the language', () => {
    const { container } = render(<icons.IconHome />)
    const el = svg(container)
    expect(el.getAttribute('viewBox')).toBe(`0 0 ${iconGrid.size} ${iconGrid.size}`)
    expect([el.getAttribute('width'), el.getAttribute('height')]).toEqual(['1em', '1em'])
    expect([el.getAttribute('stroke'), el.getAttribute('fill')]).toEqual(['currentColor', 'none'])
    expect(el.getAttribute('stroke-width')).toBe(String(iconGrid.stroke))
  })

  it('an icon with no title is decorative; a title gives it a role and a name', async () => {
    const { container, rerender } = render(<icons.IconClose />)
    expect(svg(container).getAttribute('aria-hidden')).toBe('true')
    expect(svg(container).hasAttribute('role')).toBe(false)
    rerender(<icons.IconClose title="Close" />)
    expect(svg(container).hasAttribute('aria-hidden')).toBe(false)
    expect(svg(container).getAttribute('role')).toBe('img')
    expect(container.querySelector('title')?.textContent).toBe('Close')
    expect(await violations(container)).toEqual([])
  })

  it('an icon accepts the props of an SVG element and keeps its own class', () => {
    const { container } = render(<icons.IconBack className="size-6" data-part="icon" strokeWidth={2} />)
    const el = svg(container)
    expect(el.getAttribute('class')).toBe('rtl:-scale-x-100 size-6')
    expect(el.dataset.part).toBe('icon')
    expect(el.getAttribute('stroke-width')).toBe('2')
  })

  it('an icon of direction mirrors in right-to-left, and an icon with no direction does not', () => {
    const mirrored = all.filter(([, Icon]) => {
      const { container, unmount } = render(<Icon />)
      const yes = svg(container).getAttribute('class')?.includes('rtl:-scale-x-100') ?? false
      unmount()
      return yes
    })
    expect(mirrored).toHaveLength(12)
    expect(mirrored.map(([n]) => n)).toContain('IconChevronRight')
    expect(mirrored.map(([n]) => n)).not.toContain('IconClock')
  })

  it('the numbered list has a different drawing in right-to-left, because digits do not mirror', () => {
    const { container } = render(<icons.IconListNumber />)
    const paths = [...container.querySelectorAll('path')]
    expect(paths.map((p) => p.getAttribute('class'))).toEqual(['rtl:hidden', 'ltr:hidden'])
    expect(svg(container).getAttribute('class')).toBeNull()
  })

  it('a filled icon has a fill, and its cut has the color of the surface', () => {
    const { container } = render(<icons.IconVerifiedFilled />)
    const [shape, cut] = [...container.querySelectorAll('path')]
    expect(shape?.getAttribute('fill')).toBe('currentColor')
    expect(cut?.getAttribute('stroke')).toBe('var(--mono-icon-cut, var(--mono-color-role-surface))')
    // With forced colors, each surface has the color of the page.
    expect(cut?.getAttribute('class')).toBe('forced-colors:stroke-[Canvas]')
  })
})
