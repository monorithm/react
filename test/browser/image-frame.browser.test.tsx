// @vitest-environment node
// The browser test of the Image frame: the real CSS and the real load of images in the Chrome of the computer. Each test
// name starts with the id of a clause of ir/contracts/image-frame.json.
import type { Page, Route } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { box, style } from './harness'
import { axeFindings, giveImage, type Live, live, longWord, ROOT } from './media.live'

const ENTRY = `
import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { ImageFrame } from '${ROOT}/src/components/image-frame'
const cell = (id, attrs, props, width = 200) => h('div', { id, key: id, style: { width }, ...attrs }, h(ImageFrame, { alt: 'Blue bag', ...props }))
window.mount = (cells) => createRoot(document.getElementById('app')).render(cells.map((c) => cell(...c)))
`

type Cell = [id: string, attrs: Record<string, string>, props: Record<string, unknown>, width?: number]
let env: Live
let page: Page
const mount = (cells: Cell[]) => page.evaluate((c) => (window as unknown as { mount: (c: unknown) => void }).mount(c), cells)
const state = (id: string, value: string) => page.waitForSelector(`#${id} [data-mono="image-frame"][data-state="${value}"]`)

beforeAll(async () => {
  env = await live(ENTRY)
}, 120_000)
afterAll(() => env?.browser.close())

describe('ImageFrame in Chrome', () => {
  it('image-frame/ratio: 1 : 1, 4 : 5, 9 : 16, and 16 : 9 at a width of 200 px', async () => {
    page = await env.open({}, { '/bag.svg': giveImage('#336699') })
    await mount((['square', 'portrait', 'story', 'wide'] as const).map((ratio) => [ratio, {}, { ratio, src: '/bag.svg' }]))
    const heights = { square: 200, portrait: 250, story: 355.56, wide: 112.5 }
    for (const [ratio, height] of Object.entries(heights)) expect((await box(page, `#${ratio} [data-mono]`)).height).toBeCloseTo(height, 0)
  })

  it('image-frame/no-shift: the frame has the same size while it loads, when it is loaded, and when it fails', async () => {
    let answer: ((route: Route) => void) | undefined
    const waiting = new Promise<Route>((resolve) => (answer = resolve))
    page = await env.open({}, { '/slow.svg': (route) => answer?.(route) })
    await mount([
      ['slow', {}, { src: '/slow.svg' }],
      ['bad', {}, { src: '/none.svg' }],
      ['next', {}, { processing: true }],
    ])
    const route = await waiting
    await state('bad', 'failed')
    const loading = await box(page, '#slow [data-mono]')
    expect([loading.width, loading.height]).toEqual([200, 250])
    await giveImage('#336699')(route)
    await state('slow', 'loaded')
    expect(await box(page, '#slow [data-mono]')).toEqual(loading)
    for (const id of ['bad', 'next']) expect((await box(page, `#${id} [data-mono]`)).height).toBe(250)
  })

  it('image-frame/fill: a wide image fills a portrait frame and keeps its proportions', async () => {
    page = await env.open({}, { '/wide.svg': giveImage('#336699', 800, 200) })
    await mount([['wide', { dir: 'rtl' }, { src: '/wide.svg' }]])
    await state('wide', 'loaded')
    expect(await box(page, '#wide [data-part="image"]')).toEqual(await box(page, '#wide [data-mono]'))
    expect(await style(page, '#wide [data-part="image"]', 'object-fit')).toBe('cover')
    expect(await style(page, '#wide [data-part="image"]', 'scale')).toBe('none')
  })

  it('image-frame/loading and image-frame/radius: the raised color and the radius of the theme and the density', async () => {
    page = await env.open({}, {})
    await mount([
      ['dark', { 'data-theme': 'dark', 'data-density': 'pointer' }, {}],
      ['light', { 'data-theme': 'light', 'data-density': 'touch' }, {}],
      ['small', { 'data-density': 'pointer' }, { radius: 'md' }],
    ])
    expect(await style(page, '#dark [data-mono]', 'background-color')).toBe('rgb(30, 30, 30)')
    expect(await style(page, '#light [data-mono]', 'background-color')).toBe('rgb(255, 255, 255)')
    expect(await style(page, '#dark [data-mono]', 'border-radius')).toBe('12px')
    expect(await style(page, '#light [data-mono]', 'border-radius')).toBe('14px')
    expect(await style(page, '#small [data-mono]', 'border-radius')).toBe('8px')
    expect(await box(page, '#dark [data-part="shape"]')).toEqual(await box(page, '#dark [data-mono]'))
  })

  it('image-frame/thumbnail: the thumbnail shows first, then the sharp image fades in during 150 ms', async () => {
    let answer: ((route: Route) => void) | undefined
    const waiting = new Promise<Route>((resolve) => (answer = resolve))
    page = await env.open({}, { '/small.svg': giveImage('#993333'), '/sharp.svg': (route) => answer?.(route) })
    await mount([['a', {}, { src: '/sharp.svg', thumbnail: '/small.svg' }]])
    const route = await waiting
    await page.waitForSelector('#a [data-part="shape"]', { state: 'detached' })
    expect(await style(page, '#a [data-part="image"]', 'opacity')).toBe('0')
    expect(await style(page, '#a [data-part="thumbnail"]', 'visibility')).toBe('visible')
    expect(await style(page, '#a [data-part="image"]', 'transition-duration')).toBe('0.15s')
    await giveImage('#336699')(route)
    await state('a', 'loaded')
    await page.waitForTimeout(250)
    expect(await style(page, '#a [data-part="image"]', 'opacity')).toBe('1')
    expect(await style(page, '#a [data-part="thumbnail"]', 'visibility')).toBe('hidden')
  })

  it('image-frame/lazy: the browser asks for the first image, and not for an image that is far from the screen', async () => {
    const asked: string[] = []
    const count = (route: Route) => {
      asked.push(new URL(route.request().url()).pathname)
      return giveImage('#336699')(route)
    }
    page = await env.open({}, { '/first.svg': count, '/far.svg': count })
    await page.evaluate(() => document.getElementById('app')?.style.setProperty('padding-top', '9000px'))
    await mount([
      ['one', {}, { src: '/first.svg', first: true }],
      ['two', {}, { src: '/far.svg' }],
    ])
    await state('one', 'loaded')
    expect(asked).toEqual(['/first.svg'])
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await state('two', 'loaded')
    expect(asked).toEqual(['/first.svg', '/far.svg'])
  })

  it('image-frame/source: the browser selects the smallest size that fills the frame', async () => {
    const asked: string[] = []
    const count = (route: Route) => {
      asked.push(new URL(route.request().url()).pathname)
      return giveImage('#336699')(route)
    }
    page = await env.open({}, { '/480.svg': count, '/960.svg': count, '/1600.svg': count })
    await mount([['a', {}, { src: '/960.svg', srcSet: '/480.svg 480w, /960.svg 960w, /1600.svg 1600w' }, 300]])
    await state('a', 'loaded')
    expect(asked).toEqual(['/480.svg'])
  })

  it('image-frame/retry: Try again with the keyboard asks for the image again, and the frame keeps the focus', async () => {
    let asked = 0
    page = await env.open({}, { '/bag.svg': (route) => (++asked < 3 ? route.fulfill({ status: 503, body: '' }) : giveImage('#336699')(route)) })
    await mount([['a', {}, { src: '/bag.svg' }]])
    await state('a', 'failed')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await state('a', 'failed')
    await page.waitForFunction(() => document.activeElement?.tagName === 'BUTTON')
    expect(await style(page, '#a button', 'outline-width')).toBe('2px')
    await page.keyboard.press('Enter')
    await state('a', 'loaded')
    expect(asked).toBe(3)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('data-mono'))).toBe('image-frame')
  })

  it('image-frame/failed: a frame of 64 px shows only the action, with its name', async () => {
    page = await env.open({}, {})
    await mount([
      ['small', {}, { src: '/none.svg', ratio: 'square', radius: 'md' }, 64],
      ['wide', {}, { src: '/none.svg' }, 200],
    ])
    await state('small', 'failed')
    await state('wide', 'failed')
    expect(await page.locator('#small [data-part="text"]').isVisible()).toBe(false)
    expect(await page.locator('#small button svg').isVisible()).toBe(true)
    expect(await page.locator('#wide [data-part="text"]').isVisible()).toBe(true)
    expect(await page.locator('#wide button svg').isVisible()).toBe(false)
    expect(await longWord(page, '#wide [data-part="text"]')).toBe(0)
    expect(await page.getByRole('button', { name: 'Try again' }).count()).toBe(2)
    expect(await axeFindings(page)).toEqual([])
    const [frame, button] = [await box(page, '#small [data-mono="image-frame"]'), await box(page, '#small button')]
    expect(button.x).toBeGreaterThanOrEqual(frame.x)
    expect(button.x + button.width).toBeLessThanOrEqual(frame.x + frame.width)
  })

  it('image-frame/density: the text is 12 px for pointer and 13 px for touch', async () => {
    page = await env.open({}, {})
    await mount([
      ['pointer', { 'data-density': 'pointer' }, { src: '/none.svg' }],
      ['touch', { 'data-density': 'touch' }, { src: '/none.svg' }],
    ])
    await state('touch', 'failed')
    await state('pointer', 'failed')
    expect(await style(page, '#pointer [data-part="message"]', 'font-size')).toBe('12px')
    expect(await style(page, '#touch [data-part="message"]', 'font-size')).toBe('13px')
    expect(Number.parseFloat(await style(page, '#touch button', 'min-height', '::after'))).toBe(44)
  })

  it('image-frame/motion: with reduced motion, no shimmer and no fade', async () => {
    page = await env.open({ reducedMotion: true }, { '/bag.svg': giveImage('#336699') })
    await mount([
      ['wait', {}, {}],
      ['shown', {}, { src: '/bag.svg' }],
    ])
    await state('shown', 'loaded')
    expect(await style(page, '#wait [data-part="shape"]', 'display', '::after')).toBe('none')
    expect(await style(page, '#shown [data-part="image"]', 'transition-property')).toBe('none')
    expect(await style(page, '#shown [data-part="image"]', 'opacity')).toBe('1')
  })
})
