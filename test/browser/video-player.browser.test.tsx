// @vitest-environment node
// The browser test of the Video player: a real video that code makes, the real captions, the real full screen, and the
// real CSS in the Chrome of the computer. Each test name starts with the id of a clause of ir/contracts/video-player.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { misfits } from './fits'
import { axeFindings, type Files, giveImage, iconMotion, iconSize, live, type Live, type LiveOptions, longWord, ROOT, SHOW, textSize } from './media.live'

const ENTRY = `import { createElement as h } from 'react'
import { captions, clip } from '${ROOT}/playground/media/video'
import { VideoPlayer } from '${ROOT}/src/components/video-player'
${SHOW}
window.mount = async ({ seconds = 45, size = [480, 270], lines, src, ...props }) => {
  window.film = await clip({ seconds, width: size[0], height: size[1] })
  if (lines) props.captions = { src: captions(lines, seconds), language: 'en' }
  show(h(VideoPlayer, { src: src ?? window.film, title: 'The workshop', locale: 'en', ...props }))
}`

const WIDE: LiveOptions = { viewport: { width: 1024, height: 768 } }
const PHONE: LiveOptions = { viewport: { width: 390, height: 760 }, touch: true }

let env: Live
let page: Page

const open = async (options: LiveOptions, props: object = {}, attrs: Record<string, string> = {}, width = 640, files: Files = {}) => {
  page = await env.open(options, files)
  await page.evaluate(
    async ([p, a, w]) => {
      for (const [key, value] of Object.entries(a)) document.documentElement.setAttribute(key, value)
      ;(document.getElementById('app') as HTMLElement).style.width = `${w}px`
      await (window as unknown as { mount: (props: object) => Promise<void> }).mount(p)
    },
    [props, attrs, width] as const,
  )
  await part('bar').or(part('failure')).first().waitFor()
}
const root = () => page.locator('[data-mono="video-player"]')
const part = (name: string) => page.locator(`[data-part="${name}"]`)
const loaded = () => page.waitForFunction(() => (document.querySelector('video')?.readyState ?? 0) >= 2)
const video = () => page.evaluate(() => {
  const el = document.querySelector('video') as HTMLVideoElement
  return { paused: el.paused, time: el.currentTime, muted: el.muted, length: el.duration }
})
const box = async (name: string) => {
  const b = await part(name).first().boundingBox()
  if (!b) throw new Error(`No ${name}`)
  return b
}
const css = (name: string, property: string) => part(name).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property)
const state = () => root().getAttribute('data-state')
const opacity = () => css('bar', 'opacity')

beforeAll(async () => {
  env = await live(ENTRY)
}, 120_000)
afterAll(() => env?.browser.close())

describe('Video player in Chrome', () => {
  it('video-player/size: 16:9 for each video and in each state, and controls of 36 px and 44 px', async () => {
    await open(WIDE, { size: [270, 480], lines: ['One'] })
    const size = async () => {
      const b = await root().boundingBox()
      return [b?.width, Math.round(b?.height ?? 0)]
    }
    expect(await size()).toEqual([640, 360])
    await loaded()
    // The complete picture, in a video with a different ratio.
    expect([await size(), await page.locator('video').evaluate((el) => getComputedStyle(el).objectFit)]).toEqual([[640, 360], 'contain'])
    expect([(await box('play')).width, (await box('timeline')).height, (await box('knob')).width, (await box('play-large')).width]).toEqual([36, 16, 12, 64])
    expect(await Promise.all(['play', 'sound', 'play-large'].map((name) => iconSize(part(name))))).toEqual([[20, 20], [20, 20], [32, 32]])
    // The controls are 72 px high with no shade: the bar has 46 px of shade above them.
    expect((await box('bar')).height).toBe(110)
    await open(PHONE, { lines: ['One'] }, { 'data-density': 'touch' }, 390)
    expect([(await box('play')).height, (await box('full')).width, await part('float').isVisible()]).toEqual([44, 44, false])
    // In a small player, the button at the center is above the timeline.
    const [large, line] = [await box('play-large'), await box('timeline')]
    expect(large.y + large.height).toBeLessThan(line.y)
    // In a small player with a text size of 200 %, the time is on its own line above the controls, and the other parts are
    // above it.
    await open(PHONE, { lines: ['One'] }, { 'data-density': 'touch' }, 340)
    await textSize(page, 200)
    const [time, length, play, center, above] = [await box('time'), await box('length'), await box('play'), await box('play-large'), await box('timeline')]
    expect([time.y + time.height <= play.y, length.y < time.y + time.height / 2, above.y + above.height <= time.y, center.y + center.height <= above.y]).toEqual([true, true, true, true])
    expect(await misfits(page, '[data-part="bar"]')).toEqual([])
    const [full, bar] = [await box('full'), await box('bar')]
    expect(bar.x + bar.width - full.x - full.width).toBe(10)
  })

  it('video-player/hide: the controls and the pointer go away after 3 seconds, and come back with a movement', async () => {
    await open(WIDE)
    await loaded()
    await page.mouse.click(300, 100)
    await expect.poll(async () => (await video()).time).toBeGreaterThan(0.2)
    // The pointer stays on the control of the sound.
    const sound = await box('sound')
    await page.mouse.move(sound.x + 18, sound.y + 18)
    await expect.poll(opacity).toBe('1')
    await expect.poll(opacity, { timeout: 4000 }).toBe('0')
    expect(await root().evaluate((el) => getComputedStyle(el).cursor)).toBe('none')
    // A press where a hidden control is goes to the picture: the video stops, and its sound does not change.
    await page.mouse.down()
    await page.mouse.up()
    expect([(await video()).muted, (await video()).paused]).toEqual([false, true])
    await expect.poll(opacity).toBe('1')
    await page.mouse.click(300, 100)
    await expect.poll(state).toBe('playing')
    // The press gave the focus to the player, not to the video. Thus the controls go away also after a key.
    await page.keyboard.press('ArrowRight')
    // The pointer leaves the player.
    await page.mouse.move(900, 700)
    await expect.poll(opacity).toBe('0')
  })

  it('video-player/controls: the keyboard focus shows the controls during play, with the focus ring', async () => {
    await open(WIDE)
    await loaded()
    await page.locator('video').evaluate((el) => (el as HTMLVideoElement).play())
    await expect.poll(opacity, { timeout: 4500 }).toBe('0')
    await page.keyboard.press('Tab')
    await expect.poll(opacity).toBe('1')
    const ring = (name: string) => part(name).evaluate((el) => [getComputedStyle(el).outlineWidth, getComputedStyle(el).outlineColor])
    expect(await ring('timeline')).toEqual(['2px', 'rgb(255, 255, 255)'])
    await page.keyboard.press('Tab')
    expect(await ring('play')).toEqual(['2px', 'rgb(255, 255, 255)'])
    // The focus stays, thus the controls stay.
    await page.waitForTimeout(3300)
    expect(await opacity()).toBe('1')
  }, 15_000)

  it('video-player/keys: the keys operate the video, and the page does not scroll', async () => {
    await open(WIDE)
    await loaded()
    await page.evaluate(() => {
      document.body.style.height = '4000px'
    })
    await page.keyboard.press('k')
    expect((await video()).paused).toBe(true)
    await part('play-large').click()
    await page.keyboard.press(' ')
    expect([(await video()).paused, await page.evaluate(() => scrollY)]).toEqual([true, 0])
    const { time } = await video()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('m')
    expect([Math.round((await video()).time - time), (await video()).muted]).toEqual([10, true])
    await part('play').focus()
    await page.keyboard.press(' ')
    expect((await video()).paused).toBe(false)
  })

  it('video-player/timeline: it starts at the left in right-to-left, and a drag moves the video at the release', async () => {
    await open(WIDE, {}, { dir: 'rtl' })
    await loaded()
    const line = await box('timeline')
    const y = line.y + 8
    await page.mouse.move(line.x + line.width / 9, y)
    await page.mouse.down()
    // One px more: a browser can give the position of the pointer in complete px.
    await page.mouse.move(line.x + line.width / 3 + 1, y, { steps: 4 })
    expect([await part('time').innerText(), Math.floor((await video()).time)]).toEqual(['0:15 / 0:45', 0])
    await page.mouse.up()
    await expect.poll(async () => Math.round((await video()).time)).toBe(15)
    const knob = await box('knob')
    expect(Math.abs(knob.x + 6 - line.x - line.width / 3)).toBeLessThan(2)
    // The controls follow the reading direction, and the time is next to the control of the sound.
    const [play, time, sound] = [await box('play'), await part('time').locator('span').first().boundingBox(), await box('sound')]
    expect(play.x).toBeGreaterThan(sound.x)
    expect(Math.round(sound.x - (time?.x ?? 0) - (time?.width ?? 0))).toBe(8)
  })

  it('video-player/captions: the text of the file at its time above the controls, and complete in a player of 288 px', async () => {
    const long = 'We cut the handles from one piece of leather, then we sew them by hand to the two sides of the bag.'
    await open(WIDE, { seconds: 8, lines: ['The first line', long] }, {}, 400)
    await loaded()
    await part('captions-switch').click()
    await part('play').click()
    await expect.poll(() => part('captions').allInnerTexts()).toEqual(['The first line'])
    expect([await css('captions', 'font-size'), await css('captions', 'line-height'), await css('captions', 'background-color')]).toEqual(['16px', '22px', 'rgba(0, 0, 0, 0.75)'])
    await part('play').click()
    // The caption is more important than the button at the center of a small player.
    expect(await part('play-large').isVisible()).toBe(false)
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => part('captions').allInnerTexts()).toEqual([long])
    const [panel, line] = [await box('captions'), await box('timeline')]
    expect([panel.width, panel.x, line.y - panel.y - panel.height]).toEqual([320, 40, 8])
    await open(PHONE, { seconds: 8, lines: ['We cut the handles from one piece of it,\nthen we sew them to the two sides of it'], defaultCaptions: true }, { 'data-density': 'touch' }, 288)
    await loaded()
    // The length does not fit next to the current time, thus it is on a second line. The bar keeps its height.
    const [time, length, full, player] = [await box('time'), await box('length'), await box('full'), (await root().boundingBox()) as { y: number; height: number }]
    expect([Math.round(length.y - time.y) > 10, length.y + length.height <= time.y + time.height + 0.5, length.x + length.width <= time.x + time.width + 0.5]).toEqual([true, true, true])
    expect(Math.round(player.y + player.height - full.y - full.height)).toBe(8)
    const play = await box('play-large')
    await page.touchscreen.tap(play.x + 32, play.y + 32)
    await part('captions').waitFor()
    const [shown, top] = [await box('captions'), (await root().boundingBox())?.y ?? 0]
    expect(shown.y).toBeGreaterThanOrEqual(top)
    expect(await axeFindings(page)).toEqual([])
    // With no controls, the panel is 8 px from the bottom edge.
    await page.touchscreen.tap(20, 20)
    await expect.poll(opacity).toBe('0')
    const hidden = await box('captions')
    expect([hidden.y >= top, Math.round(top + 162 - hidden.y - hidden.height)]).toEqual([true, 8])
    // With a text size of 200 %, the time is on its own line above the controls, and the panel is above the timeline.
    await open(PHONE, { seconds: 8, lines: ['The first line'], defaultCaptions: true }, { 'data-density': 'touch' }, 368)
    await textSize(page, 200)
    await loaded()
    const start = await box('play-large')
    await page.touchscreen.tap(start.x + start.width / 2, start.y + start.height / 2)
    await part('captions').waitFor()
    const [large, timeline] = [await box('captions'), await box('timeline')]
    expect(timeline.y - large.y - large.height).toBeCloseTo(8, 0)
  })

  it('video-player/captions-size: the captions follow the text size of the user, and they stop at 20 px in a player of 480 px, and later in a wider player', async () => {
    const look = async () => [await css('captions', 'font-size'), await css('captions', 'line-height')]
    const lines = ['We cut the handles from one piece of it,\nthen we sew them to the two sides of it']
    for (const [width, usual, large] of [[375, ['16px', '22px'], ['20px', '28px']], [480, ['16px', '22px'], ['20px', '28px']], [600, ['16px', '22px'], ['25px', '35px']], [768, ['16px', '22px'], ['32px', '44px']]] as const) {
      await open(WIDE, { seconds: 8, lines, defaultCaptions: true }, {}, width)
      await loaded()
      await part('play').click()
      await part('captions').waitFor()
      await part('play').click()
      expect(await look(), `${width} px`).toEqual(usual)
      await textSize(page, 200)
      expect(await look(), `${width} px with 200 %`).toEqual(large)
      const [panel, timeline] = [await box('captions'), await box('timeline')]
      expect([width, panel.y + panel.height <= timeline.y, await misfits(page, '[data-part="captions"]')]).toEqual([width, true, []])
    }
  })

  it('video-player/captions: with a text size of 200 %, no caption of two usual lines is below the button at the center', async () => {
    await open(WIDE, { seconds: 8, lines: ['We cut the handles from one piece of it,\nthen we sew them to the two sides of it'], defaultCaptions: true }, {}, 640)
    await loaded()
    await part('play').click()
    await part('captions').waitFor()
    await part('play').click()
    // At the usual text size, the captions have space below the button.
    await part('play-large').waitFor()
    await textSize(page, 200)
    for (const width of [480, 640, 960, 1000]) {
      await page.evaluate((w) => void ((document.getElementById('app') as HTMLElement).style.width = `${w}px`), width)
      const button = part('play-large')
      const free = !(await button.isVisible()) || (await box('play-large')).y + 64 <= (await box('captions')).y
      expect([width, free, await button.isVisible()]).toEqual([width, true, width >= 960])
    }
  })

  it('video-player/full-screen: the complete player, with the captions, and the F key closes it', async () => {
    await open(WIDE, { lines: ['The first line'], defaultCaptions: true })
    await loaded()
    expect(await root().evaluate((el) => getComputedStyle(el).borderRadius)).toBe('12px')
    await part('full').click()
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.getAttribute('data-mono'))).toBe('video-player')
    const size = await page.evaluate(() => [innerWidth, innerHeight])
    const b = await root().boundingBox()
    expect([b?.width, b?.height, await root().evaluate((el) => getComputedStyle(el).borderRadius)]).toEqual([...size, '0px'])
    await expect.poll(() => part('full').getAttribute('aria-label')).toBe('Exit full screen')
    // tooltip/layer and tooltip/stay: the tip of a control is above the video, and the pointer can go onto it. The browser makes
    // each element out of the full screen inert.
    await part('sound').hover()
    const tip = page.locator('[role="tooltip"]')
    await tip.waitFor()
    const at = (await tip.boundingBox()) as { x: number; y: number; width: number; height: number }
    const middle = [at.x + at.width / 2, at.y + at.height / 2] as const
    await page.mouse.move(...middle, { steps: 6 })
    await page.waitForTimeout(300)
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role="tooltip"]')?.textContent, middle)).toBe('Turn off sound')
    await page.keyboard.press('f')
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull()
  })

  it('video-player/waiting: the spinner shows while the browser waits for the file', async () => {
    let answer = () => {}
    const slow = new Promise<void>((done) => {
      answer = done
    })
    await open(WIDE, { src: '/slow.webm' }, {}, 640, { '/slow.webm': async (route) => slow.then(() => route.fulfill({ status: 404, body: '' })) })
    await part('play').click()
    expect(await css('spinner-place', 'opacity')).toBe('0')
    await expect.poll(() => css('spinner-place', 'opacity')).toBe('1')
    expect([(await box('spinner-place')).width, await part('spinner-place').locator('svg').evaluate((el) => getComputedStyle(el).width)]).toEqual([64, '24px'])
    expect(await part('play').getAttribute('aria-label')).toBe('Pause video')
    answer()
    // The file is not there, thus the wait ends with the failure.
    await part('failure').waitFor()
  })

  it('video-player/ended: the last picture stays, and Replay starts the video again', async () => {
    await open(WIDE, { seconds: 2 })
    await loaded()
    await part('play-large').click()
    await expect.poll(state, { timeout: 5000 }).toBe('ended')
    expect([(await video()).time, await css('replay', 'height'), await part('time').innerText()]).toEqual([2, '28px', '0:02 / 0:02'])
    await part('replay').click()
    await expect.poll(state).toBe('playing')
    expect((await video()).time).toBeLessThan(1.5)
    // The user moves a video that does not play to its end, two times.
    await part('play').click()
    await expect.poll(state).toBe('paused')
    await part('timeline').locator('input').focus()
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('End')
      await expect.poll(state).toBe('ended')
      await page.waitForTimeout(200)
    }
    expect([(await video()).time, await part('replay').isVisible(), await state()]).toEqual([2, true, 'ended'])
    // With a larger text, the button is higher than 28 px.
    await textSize(page, 200)
    expect((await box('replay')).height).toBeGreaterThan(28)
  })

  it('video-player/failed: Try again loads the file again and plays it', async () => {
    let film: Buffer | undefined
    await open(WIDE, { src: '/film.webm', seconds: 6 }, {}, 640, {
      '/film.webm': (route) => (film ? route.fulfill({ contentType: 'video/webm', body: film }) : route.fulfill({ status: 404, body: '' })),
    })
    await part('failure').waitFor()
    const b = await root().boundingBox()
    expect([Math.round(b?.height ?? 0), await part('failure').innerText()]).toEqual([360, 'Cannot play this video\nTry again'])
    expect(await longWord(page, '[data-part="failure"]')).toBe(0)
    film = Buffer.from(await page.evaluate(async () => Array.from(new Uint8Array(await (await fetch((window as unknown as { film: string }).film)).arrayBuffer()))))
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect.poll(async () => (await video()).length).toBe(6)
    // The user did not press play before the failure, thus the video waits for the user. The focus is on play.
    expect([(await video()).paused, await page.evaluate(() => document.activeElement?.getAttribute('data-part'))]).toEqual([true, 'play'])
  })

  it('video-player/press: on a phone, a tap shows the controls and the button at the center pauses', async () => {
    await open(PHONE, {}, { 'data-density': 'touch' }, 390)
    await loaded()
    const center = await box('play-large')
    const tapCenter = () => page.touchscreen.tap(center.x + 32, center.y + 32)
    await tapCenter()
    await expect.poll(async () => (await video()).paused).toBe(false)
    await expect.poll(opacity, { timeout: 4500 }).toBe('0')
    // The first tap at the center shows the controls. The second tap pauses.
    await tapCenter()
    await expect.poll(opacity).toBe('1')
    expect((await video()).paused).toBe(false)
    await tapCenter()
    await expect.poll(async () => (await video()).paused).toBe(true)
  }, 15_000)

  it('video-player/motion: no fade with reduced motion, and the same colors in the two themes', async () => {
    const colors = async () => [await css('play', 'color'), await css('time', 'color'), await css('bar', 'background-image'), await css('play-large', 'background-color')]
    await open(WIDE, { poster: '/poster.svg' }, { 'data-theme': 'dark' }, 640, { '/poster.svg': giveImage('#fff') })
    const [dark, fade] = [await colors(), await css('bar', 'transition-duration')]
    await open({ ...WIDE, reducedMotion: true }, { poster: '/poster.svg' }, { 'data-theme': 'light' }, 640, { '/poster.svg': giveImage('#fff') })
    expect([await colors(), fade, await css('bar', 'transition-property')]).toEqual([dark, '0.15s', 'none'])
    // The icons only fade.
    expect(await iconMotion(part('sound'))).toEqual([['opacity 100'], ['opacity 100']])
    await open(WIDE)
    expect(await iconMotion(part('sound'))).toEqual([['opacity 150', 'scale 150'], ['opacity 150', 'scale 150']])
  })
})
