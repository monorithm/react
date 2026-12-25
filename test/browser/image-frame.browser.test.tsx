// @vitest-environment node
// The browser test of the Image frame: the real CSS and the real load of images in the Chrome of the computer. Each test
// name starts with the id of a clause of ir/contracts/image-frame.json.
import type { Page, Route } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { box, style } from './harness'
import { axeFindings, giveImage, type Live, live, longWord, ROOT, SHOW } from './media.live'

const ENTRY = `
import { createElement as h } from 'react'
import { ImageFrame } from '${ROOT}/src/components/image-frame'
${SHOW}
const cell = (id, attrs, props, width = 200) => h('div', { id, key: id, style: { width }, ...attrs }, h(ImageFrame, { alt: 'Blue bag', ...props }))
window.mount = (cells) => show(cells.map((c) => cell(...c)))

// The pages of an app that keeps one root: two cards, the page of the first photo with the same image, the page with a
// larger image that is not loaded, and a page with no shared photo.
const photo = (left, top, width, props) =>
  h('div', { key: left, style: { position: 'absolute', left, top, width } }, h(ImageFrame, { alt: 'Blue bag', src: '/bag.svg', ...props }))
const pages = {
  cards: [photo(40, 300, 160, { ratio: 'square', transitionName: '42/blue bag' }), photo(240, 300, 160, { ratio: 'square', transitionName: 'none' })],
  photo: photo(500, 20, 400, { transitionName: '42/blue bag' }),
  large: photo(500, 20, 400, { transitionName: '42/blue bag', src: '/large.svg', thumbnail: '/bag.svg' }),
  plain: photo(500, 20, 400, {}),
}
let app
window.go = (name) => {
  app ??= createRoot(document.body.appendChild(document.createElement('div')))
  flushSync(() => app.render(pages[name]))
}
`

type Cell = [id: string, attrs: Record<string, string>, props: Record<string, unknown>, width?: number]
let env: Live
let page: Page
const mount = (cells: Cell[]) => page.evaluate((c) => (window as unknown as { mount: (c: unknown) => void }).mount(c), cells)
const state = (id: string, value: string) => page.waitForSelector(`#${id} [data-mono="image-frame"][data-state="${value}"]`)

interface Move {
  part: string
  duration: number
  easing: string
  changes: string[]
}

/**
 * Changes the page in a view transition of the browser. It gives the animations of each photo by its name, and the look
 * of the parts of the first photo at one time, in ms. The default is the half of the move.
 */
const change = (to: string, time = 180) =>
  page.evaluate(
    async ([target, at]) => {
      const root = document.documentElement
      const transition = document.startViewTransition(() => (window as unknown as { go: (page: string) => void }).go(target))
      await transition.ready
      // The browser has the small image, thus the new frame shows the photo at the start of the move, and not the shape.
      const empty = document.querySelector('[data-part="shape"]') !== null
      const moves: Record<string, Move[]> = {}
      const animations = document.getAnimations().filter((a) => (a.effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition'))
      for (const animation of animations) {
        const effect = animation.effect as KeyframeEffect
        const [, part = '', name = ''] = /^::view-transition-([a-z-]+)\((.+)\)$/.exec(effect.pseudoElement ?? '') ?? []
        const [first, ...others] = effect.getKeyframes().map(({ offset, computedOffset, easing, composite, ...values }) => ({ easing, values }))
        const changes = [first, ...others].flatMap((frame) => Object.keys(frame?.values ?? {}))
        ;(moves[name] ??= []).push({ part, duration: Number(effect.getComputedTiming().duration), easing: first?.easing ?? '', changes: [...new Set(changes)].sort() })
        animation.pause()
        animation.currentTime = at
      }
      const look = (part: string) => {
        const { width, height, objectFit, overflow, borderRadius, opacity } = getComputedStyle(root, `::view-transition-${part}(mono-42_2f_blue_20_bag)`)
        return { box: [width, height].map((size) => Math.round(Number.parseFloat(size))), objectFit, overflow, borderRadius, opacity: Number(Number(opacity).toFixed(2)) }
      }
      const parts = { group: look('group'), pair: look('image-pair'), old: look('old'), new: look('new') }
      for (const animation of animations) animation.finish()
      await transition.finished
      return { empty, moves, parts }
    },
    [to, time] as const,
  )
const go = (to: string) => page.evaluate((target) => (window as unknown as { go: (page: string) => void }).go(target), to)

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
    // The shimmer stops after 5 s.
    const shimmer = await page.locator('#dark [data-part="shape"]').evaluate((el) => el.getAnimations({ subtree: true }).map((a) => a.effect?.getComputedTiming().activeDuration))
    expect(shimmer).toHaveLength(1)
    expect(shimmer[0]).toBeCloseTo(5000, 0)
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

  it('image-frame/failed and tooltip/icon-only: a frame of 64 px shows only the action, with its name in a tip', async () => {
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
    // The tip: only while the label is not in view.
    const tips = () => page.locator('[role="tooltip"]').allTextContents()
    await page.hover('#small button')
    await expect.poll(tips).toEqual(['Try again'])
    await page.mouse.move(0, 0)
    await expect.poll(tips).toEqual([])
    await page.hover('#wide button')
    await page.waitForTimeout(700)
    expect(await tips()).toEqual([])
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

  it('image-frame/shared-element: the photo of a card moves to its place on the page in 360 ms, and with reduced motion it only fades', async () => {
    const name = 'mono-42_2f_blue_20_bag'
    // The large image never comes.
    const files = { '/bag.svg': giveImage('#336699', 800, 1000), '/large.svg': () => undefined }
    const loaded = () => page.waitForSelector('[data-mono="image-frame"][data-state="loaded"]')
    page = await env.open({}, files)
    await go('cards')
    await loaded()
    const { empty, moves, parts } = await change('photo')
    expect(empty).toBe(false)
    const curve = 'cubic-bezier(0.65, 0, 0.35, 1)'
    const group = moves[name]?.filter((move) => move.part === 'group') ?? []
    expect(group).toHaveLength(1)
    expect(group[0]).toMatchObject({ duration: 360, easing: curve })
    expect(group[0]?.changes).toEqual(expect.arrayContaining(['height', 'transform', 'width']))
    for (const part of ['old', 'new']) {
      const fades = moves[name]?.filter((move) => move.part === part) ?? []
      expect(fades.some((move) => move.changes.includes('opacity'))).toBe(true)
      for (const fade of fades) expect(fade).toMatchObject({ duration: 360, easing: curve })
    }
    // At the half, from 160 x 160 to 400 x 500: the two images fill the group, and the pair cuts them with the radius.
    expect(parts.group.box).toEqual([280, 330])
    expect(parts.pair).toMatchObject({ box: [280, 330], overflow: 'clip', borderRadius: '12px' })
    for (const image of [parts.old, parts.new]) expect(image).toMatchObject({ box: [280, 330], objectFit: 'cover', opacity: 0.5 })
    // The photo of the other card has no place on the page.
    expect(moves['mono-none']?.map((move) => [move.part, move.duration])).toEqual(moves['mono-none']?.map(() => ['old', 150]))
    expect(moves['mono-none']?.length).toBeGreaterThan(0)

    // A photo with no name is a part of the page. The rules stay in the head.
    const plain = await change('plain')
    expect(Object.keys(plain.moves).sort()).toEqual([name, 'root'].sort())
    expect(await style(page, '[data-mono="image-frame"]', 'view-transition-name')).toBe('none')
    expect(await page.locator('head style[data-href="mono-shared-photo"]').count()).toBe(1)

    const still = async (to: string) => {
      await go('cards')
      await loaded()
      const reduced = await change(to, 200)
      expect(reduced.empty).toBe(false)
      const all = reduced.moves[name] ?? []
      expect(all.map((move) => move.part).sort()).toEqual(expect.arrayContaining(['new', 'old']))
      expect(all.flatMap((move) => move.changes).filter((property) => property !== 'opacity' && property !== 'mixBlendMode')).toEqual([])
      expect(all.map((move) => move.duration)).toEqual(all.map(() => 150))
      expect(reduced.parts.group.box).toEqual([400, 500])
      // After its fade, the old image does not come back.
      expect([reduced.parts.old.opacity, reduced.parts.new.opacity]).toEqual([0, 1])
      return reduced.parts
    }
    await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'))
    await still('photo')
    // The attribute also operates on an element around the photo, and the corners keep the radius of the frame.
    await page.evaluate(() => {
      document.documentElement.removeAttribute('data-motion')
      document.body.setAttribute('data-motion', 'reduced')
    })
    expect((await still('photo')).pair.borderRadius).toBe('12px')
    page = await env.open({ reducedMotion: true }, files)
    await still('large')
  })
})
