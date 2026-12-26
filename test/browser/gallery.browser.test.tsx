// @vitest-environment node
// The browser test of the Gallery: the real scroll, the real gestures, and the real CSS in the Chrome of the computer.
// Each test name starts with the id of a clause of ir/contracts/gallery.json.
import type { CDPSession, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { misfits } from './fits'
import { axeFindings, giveImage, type Live, live, type LiveOptions, ROOT, SHOW, textSize } from './media.live'

const ENTRY = `import { createElement as h } from 'react'
import { MomentProvider } from '${ROOT}/src/contexts/moment-context'
import { Gallery } from '${ROOT}/src/components/gallery'
${SHOW}
const photos = (count) => Array.from({ length: count }, (_, i) => ({ src: '/' + (i + 1) + '.svg' }))
window.moments = []
window.mount = (count = 6, props = {}) => show(
  h(MomentProvider, { onMoment: (m) => { if (m.source === 'gallery') window.moments.push(m.moment) } },
    h(Gallery, { title: 'Travel bag', photos: photos(count), first: true, locale: 'en', ...props })))`

const files = Object.fromEntries(['#a33', '#3a3', '#33a', '#aa3', '#3aa', '#a3a', '#777'].map((color, i) => [`/${i + 1}.svg`, giveImage(color)]))
let env: Live
let page: Page

const WIDE: LiveOptions = { viewport: { width: 1024, height: 768 } }
const PHONE: LiveOptions = { viewport: { width: 400, height: 760 }, touch: true }

const open = async (options: LiveOptions, attrs: Record<string, string> = {}, count = 6, width = 480) => {
  page = await env.open(options, files)
  await page.evaluate(
    ([a, n, w]) => {
      for (const [key, value] of Object.entries(a as Record<string, string>)) document.documentElement.setAttribute(key, value)
      ;(document.getElementById('app') as HTMLElement).style.width = `${w}px`
      ;(window as unknown as { mount: (count: number) => void }).mount(n as number)
    },
    [attrs, count, width] as const,
  )
  await page.locator('[data-part="track"] img[data-shown]').first().waitFor()
}
const part = (name: string) => page.locator(`[data-part="${name}"]`)
const box = async (name: string) => {
  const b = await part(name).first().boundingBox()
  if (!b) throw new Error(`No ${name}`)
  return b
}
const css = (name: string, property: string) => part(name).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property)
/** The photo at the center of the row, from its color. The position is stable when the scroll ends. */
const shown = (name = 'track') => part(name).evaluate((el) => Math.abs(el.scrollLeft) / el.clientWidth)
const moments = () => page.evaluate(() => (window as unknown as { moments: string[] }).moments)

/** Real touches of the browser, thus the browser decides between a scroll and a gesture. */
const fingers = async () => {
  const cdp: CDPSession = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: [number, number][]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  return {
    swipe: async (from: number, to: number, y = 300) => {
      await send('touchStart', [[from, y]])
      for (let i = 1; i <= 8; i++) await send('touchMove', [[from + ((to - from) * i) / 8, y]])
      await send('touchEnd', [])
    },
    send,
  }
}

beforeAll(async () => {
  env = await live(ENTRY)
}, 120_000)
afterAll(() => env?.browser.close())

describe('Gallery in Chrome', () => {
  it('gallery/thumbnails: a column of 64 x 80 px, 12 px from the photo, with a ring on the current one', async () => {
    await open(WIDE)
    const [first, second, frame] = [await part('thumbnail').nth(0).boundingBox(), await part('thumbnail').nth(1).boundingBox(), await box('frame')]
    expect([first?.width, first?.height, (second?.y ?? 0) - (first?.y ?? 0) - 80]).toEqual([64, 80, 8])
    expect([frame.x - (first?.x ?? 0) - 64, frame.width, frame.height]).toEqual([12, 404, 505])
    expect([await css('frame', 'border-top-left-radius'), await part('dots').isVisible()]).toEqual(['12px', false])
    const ring = (n: number) => part('thumbnail').nth(n).evaluate((el) => getComputedStyle(el).boxShadow)
    expect([(await ring(0)).includes('0px 0px 0px 2px'), (await ring(1)).includes('inset')]).toEqual([true, true])
  })

  it('gallery/arrows and gallery/keys: the arrows show on hover and with the focus, and the row of the photos has a ring', async () => {
    await open(WIDE)
    const opacity = () => part('next').evaluate((el) => getComputedStyle(el.parentElement as Element).opacity)
    expect(await opacity()).toBe('0')
    await part('frame').hover()
    await expect.poll(opacity).toBe('1')
    await part('next').click()
    await expect.poll(() => shown()).toBe(1)
    expect(await part('counter').textContent()).toBe('2 / 6')
    await page.mouse.move(900, 700)
    await expect.poll(opacity).toBe('0')
    await page.keyboard.press('Tab')
    await expect.poll(async () => [await page.evaluate(() => document.activeElement?.getAttribute('data-part')), await part('expand').evaluate((el) => getComputedStyle(el).outlineWidth)]).toEqual(['expand', '2px'])
    // A scroll that an arrow starts is not a swipe.
    expect(await moments()).toEqual(['select'])
    // The next action, the previous action, and then the row.
    for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Tab')
    expect([await page.evaluate(() => document.activeElement?.getAttribute('data-part')), await css('ring', 'display'), await css('ring', 'outline-width')]).toEqual(['track', 'block', '2px'])
    await page.keyboard.press('ArrowLeft')
    await expect.poll(() => shown()).toBe(0)
    // Two fast presses go two photos further: the second one does not start from the photo that the scroll is at.
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => shown()).toBe(2)
    await page.waitForTimeout(400)
    expect([await shown(), await part('counter').textContent()]).toEqual([2, '3 / 6'])
    expect(await axeFindings(page)).toEqual([])
  })

  it('gallery/swipe: from edge to edge with no radius, and a swipe moves one photo', async () => {
    await open(PHONE, { 'data-density': 'touch' }, 6, 400)
    const frame = await box('frame')
    expect([frame.x, frame.width, await css('frame', 'border-top-left-radius'), await part('thumbnails').isVisible()]).toEqual([0, 400, '0px', false])
    const counter = await box('counter')
    expect([counter.y - frame.y, frame.width - counter.x - counter.width]).toEqual([12, 12])
    const { swipe } = await fingers()
    await swipe(340, 60)
    await expect.poll(() => shown()).toBe(1)
    expect([await part('counter').textContent(), await moments()]).toEqual(['2 / 6', ['snap']])
    await swipe(60, 340)
    await expect.poll(() => shown()).toBe(0)
    expect(await part('counter').textContent()).toBe('1 / 6')
  })

  it('gallery/dots: 6 px dots, 16 px for the current one, and no dots for seven photos', async () => {
    await open(PHONE, {}, 6, 400)
    const widths = () => part('dots').evaluate((el) => [...el.children].map((c) => Math.round(c.getBoundingClientRect().width)))
    expect(await widths()).toEqual([16, 6, 6, 6, 6, 6])
    expect(await part('dots').evaluate((el) => getComputedStyle(el.children[0] as Element).transitionDuration)).toBe('0.28s')
    await (await fingers()).swipe(340, 60)
    await expect.poll(widths).toEqual([6, 16, 6, 6, 6, 6])
    await open(PHONE, {}, 7, 400)
    expect(await part('dots').count()).toBe(0)
  })

  it('gallery/direction: in right-to-left, the first photo is at the right, and a swipe to the right goes to the next one', async () => {
    await open(PHONE, { dir: 'rtl' }, 6, 400)
    await (await fingers()).swipe(60, 340)
    await expect.poll(() => shown()).toBe(1)
    expect(await part('counter').textContent()).toBe('2 / 6')
    await open(WIDE, { dir: 'rtl' })
    const [thumbnail, frame] = [await box('thumbnail'), await box('frame')]
    expect(thumbnail.x - frame.x - frame.width).toBe(12)
    // The arrow of the next photo is at the left and points to the left.
    expect((await box('next')).x - frame.x).toBe(12)
    await part('thumbnail').first().focus()
    await page.keyboard.press('ArrowLeft')
    await expect.poll(() => shown()).toBe(1)
  })

  it('gallery/viewer: the full screen, the complete photo, and the focus goes back at the close', async () => {
    await open(WIDE, { 'data-theme': 'light' })
    await part('thumbnail').nth(2).click()
    await part('photo').nth(2).click()
    await part('viewer').waitFor()
    expect(await box('viewer')).toMatchObject({ x: 0, y: 0, width: 1024, height: 768 })
    expect([await shown('viewer-track'), await part('viewer-counter').textContent()]).toEqual([2, '3 / 6'])
    // The viewer is dark in the light theme.
    expect(await css('viewer', 'background-color')).toBe('rgb(24, 24, 24)')
    expect(await part('viewer-track').locator('img').nth(2).evaluate((el) => getComputedStyle(el).objectFit)).toBe('contain')
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => shown('viewer-track')).toBe(3)
    // gallery/announce: the open viewer hides the page behind it, but not the text for assistive technology.
    expect(await page.getByRole('status').filter({ hasText: 'Travel bag, photo 4 of 6' }).count()).toBe(1)
    expect(await page.getByRole('button', { name: 'Photo 4 of 6' }).count()).toBe(0)
    expect(await axeFindings(page)).toEqual([])
    // With a text size of 200 %, also in a small window, no text of the viewer is cut.
    await textSize(page, 200)
    expect(await misfits(page, '[data-part="viewer"]')).toEqual([])
    await page.setViewportSize({ width: 360, height: 700 })
    expect(await misfits(page, '[data-part="viewer"]')).toEqual([])
    await page.keyboard.press('Escape')
    await part('viewer').waitFor({ state: 'detached' })
    expect([await shown(), await page.evaluate(() => document.activeElement?.getAttribute('data-part'))]).toEqual([3, 'expand'])
  })

  it('gallery/viewer and gallery/zoom: on a touch screen, an arrow that does not show takes no tap', async () => {
    await open(PHONE, { 'data-density': 'touch' }, 6, 400)
    const center = async (name: string) => {
      const { x, y, width, height } = await box(name)
      return [x + width / 2, y + height / 2] as const
    }
    await page.touchscreen.tap(...(await center('next')))
    await part('viewer').waitFor()
    expect(await part('viewer-counter').textContent()).toBe('1 / 6')
    // A second tap comes later than a double tap.
    await page.waitForTimeout(500)
    const next = await part('viewer').locator('[data-part="next"]').boundingBox()
    const [x, y] = [(next?.x ?? 0) + 22, (next?.y ?? 0) + 22]
    await page.touchscreen.tap(x, y)
    await page.touchscreen.tap(x, y)
    const photo = part('viewer-track').locator('[data-part="photo"]').first()
    await expect.poll(() => photo.evaluate((el) => (el as HTMLElement).style.scale)).toBe('2')
    expect(await part('viewer-counter').textContent()).toBe('1 / 6')
  })

  it('gallery/zoom: a double tap on the photo opens the viewer with the zoom at this point', async () => {
    await open(PHONE, { 'data-density': 'touch' }, 6, 400)
    await page.touchscreen.tap(100, 200)
    await page.touchscreen.tap(100, 200)
    const photo = part('viewer-track').locator('[data-part="photo"]').first()
    await expect.poll(() => photo.evaluate((el) => (el as HTMLElement).style.scale)).toBe('2')
    // The left part of the photo comes into view.
    expect(await photo.evaluate((el) => Number.parseFloat((el as HTMLElement).style.translate))).toBeGreaterThan(50)
    await page.waitForTimeout(400)
    await page.touchscreen.tap(200, 400)
    await page.touchscreen.tap(200, 400)
    await expect.poll(() => photo.evaluate((el) => (el as HTMLElement).style.scale)).toBe('')
  })

  it('gallery/zoom: a pinch changes the zoom, and a drag moves the photo and not the row', async () => {
    await open(PHONE, { 'data-density': 'touch' }, 6, 400)
    await part('expand').evaluate((el) => (el as HTMLElement).click())
    await part('viewer').waitFor()
    const photo = part('viewer-track').locator('[data-part="photo"]').first()
    const style = () => photo.evaluate((el) => [(el as HTMLElement).style.scale, (el as HTMLElement).style.translate])
    const { send, swipe } = await fingers()
    await send('touchStart', [[180, 400], [220, 400]])
    for (let i = 1; i <= 6; i++) await send('touchMove', [[180 - i * 10, 400], [220 + i * 10, 400]])
    // 40 px became 160 px.
    expect(Number((await style())[0])).toBeCloseTo(4, 1)
    await send('touchEnd', [])
    await expect.poll(async () => Number((await style())[0])).toBeCloseTo(4, 1)
    const before = Number.parseFloat((await style())[1] ?? '')
    await swipe(300, 200, 400)
    expect(Number.parseFloat((await style())[1] ?? '') - before).toBeCloseTo(-87.5, 0)
    expect([await shown('viewer-track'), await part('viewer-counter').textContent()]).toEqual([0, '1 / 6'])
    // The photo is at its edge. After a turn of the phone, it is at its edge again, and it fills the stage.
    for (let i = 0; i < 6; i++) await swipe(350, 50, 400)
    await page.setViewportSize({ width: 760, height: 400 })
    const beyond = () =>
      photo.evaluate((el) => {
        const track = el.closest('[data-part="viewer-track"]') as HTMLElement
        const { naturalWidth, naturalHeight } = el.querySelector('img:not([aria-hidden])') as HTMLImageElement
        const width = (Number((el as HTMLElement).style.scale) * track.clientHeight * naturalWidth) / naturalHeight
        return Math.round(Math.abs(Number.parseFloat((el as HTMLElement).style.translate)) - (width - track.clientWidth) / 2)
      })
    await expect.poll(beyond).toBe(0)
  })

  it('gallery/motion: spring-sheet for the zoom, and no motion with reduced motion', async () => {
    await open(WIDE)
    await part('expand').click()
    const motion = () => part('viewer-track').locator('[data-part="photo"]').first().evaluate((el) => [getComputedStyle(el).transitionProperty, getComputedStyle(el).transitionDuration])
    expect(await motion()).toEqual(['translate, scale', '0.372s'])
    await open({ ...WIDE, reducedMotion: true })
    await part('expand').click()
    expect((await motion())[0]).toBe('none')
    await page.keyboard.press('ArrowRight')
    // The new photo is there at the next frame.
    expect(await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done((document.querySelector('[data-part="viewer-track"]') as HTMLElement).scrollLeft))))).toBe(1024)
  })

  it('gallery/target: a control is 36 px for pointer and 44 px for touch', async () => {
    await open(WIDE)
    expect([(await box('expand')).width, (await box('next')).height]).toEqual([36, 36])
    await open(WIDE, { 'data-density': 'touch' })
    expect([(await box('expand')).width, (await box('next')).height]).toEqual([44, 44])
  })

  it('gallery/load: a photo that is far from the frame does not load', async () => {
    page = await env.open(WIDE, files)
    const asked: string[] = []
    page.on('request', (r) => asked.push(new URL(r.url()).pathname))
    await page.evaluate(() => {
      const spacer = document.createElement('div')
      // When Chrome finds that the connection is slow, for example on a busy computer, it loads a photo from more than 8000 px.
      spacer.style.height = '20000px'
      document.body.prepend(spacer)
      ;(window as unknown as { mount: (count: number, props: object) => void }).mount(6, { first: true })
    })
    await expect.poll(() => asked).toEqual(['/1.svg'])
  })
})
