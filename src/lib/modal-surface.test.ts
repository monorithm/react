// The tests of topSurface: the element that hides the rest of the page from a screen reader.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { topSurface } from './modal-surface'

const surface = () => topSurface()?.id ?? topSurface()
const show = (html: string) => void (document.body.innerHTML = html)
/** jsdom has no full screen. */
const fill = (id: string) => vi.stubGlobal('document', new Proxy(document, { get: (page, key) => (key === 'fullscreenElement' ? page.getElementById(id) : Reflect.get(page, key, page)) }))

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('topSurface', () => {
  it('gives the last modal surface that is open, and null for a page with none', () => {
    show('<main></main><div id="popover" role="dialog"></div><div role="dialog" aria-modal="false"></div><dialog></dialog>')
    expect(surface()).toBe(null)
    show('<div id="one" aria-modal="true"></div><main></main>')
    expect(surface()).toBe('one')
    show('<div id="one" aria-modal="true"></div><div id="two" aria-modal="true"></div>')
    expect(surface()).toBe('two')
    show('<div aria-modal="true"></div><dialog id="native" open></dialog>')
    expect(surface()).toBe('native')
  })

  it('gives undefined while the top surface closes, also when a different one is open below it', () => {
    for (const closing of ['<div aria-modal="true" data-closed=""></div>', '<div aria-modal="true" data-state="closed"></div>', '<div inert><div aria-modal="true"></div></div>']) {
      show(`<div aria-modal="true" id="sheet"></div>${closing}`)
      expect(surface()).toBe(undefined)
    }
    show('<div aria-modal="true" data-closed=""></div><div aria-modal="true" id="sheet" data-open=""></div>')
    expect(surface()).toBe('sheet')
  })

  it('ignores a surface that the page does not show', () => {
    show('<div aria-modal="true" id="open"></div><div aria-modal="true" id="kept" data-closed="" hidden></div>')
    const kept = document.getElementById('kept') as HTMLElement
    kept.checkVisibility = () => false
    expect(surface()).toBe('open')
  })

  it('ignores a surface that a different surface above it hides, for example a sheet below a full-screen list', () => {
    show('<div aria-hidden="true"><div aria-modal="true" id="sheet"></div></div><div role="dialog" id="list"></div>')
    expect(surface()).toBe(null)
    show('<div><div aria-modal="true" id="sheet"></div></div>')
    expect(surface()).toBe('sheet')
  })

  it('gives the element that fills the screen, or the modal surface in it', () => {
    show('<div aria-modal="true" id="behind"></div><div id="player"></div>')
    fill('player')
    expect(surface()).toBe('player')
    show('<div id="player"><div aria-modal="true" id="menu"></div></div><div aria-modal="true" id="behind"></div>')
    expect(surface()).toBe('menu')
  })
})
