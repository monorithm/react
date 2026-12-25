// @vitest-environment node
// The browser test of the Audio player: the real CSS and real sound in the Chrome of the computer. The code makes each
// sound file. Each test name starts with the id of a clause of ir/contracts/audio-player.json.
import type { Page, Route } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { box, style } from './harness'
import { misfits } from './fits'
import { axeFindings, iconMotion, iconSize, live, type Live, longWord, ROOT, SHOW, textSize } from './media.live'

const ENTRY = `
import { createElement as h } from 'react'
import { AudioPlayer } from '${ROOT}/src/components/audio-player'
${SHOW}
const peaks = Array.from({ length: 36 }, (_, i) => 0.2 + ((i * 7) % 9) / 10)
const cell = (id, attrs, props, width = 480) =>
  h('div', { id, key: id, style: { width, padding: 8 }, ...attrs }, h(AudioPlayer, { title: id, peaks, locale: 'en', ...props }))
window.mount = (cells) => show(cells.map((c) => cell(...c)))
`

/** A sound file (WAV, 8 kHz, 16 bit) with a low tone. */
function wav(seconds: number): Buffer {
  const rate = 8000
  const samples = Math.round(seconds * rate)
  const file = Buffer.alloc(44 + samples * 2)
  file.write('RIFF', 0)
  file.writeUInt32LE(36 + samples * 2, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(rate, 24)
  file.writeUInt32LE(rate * 2, 28)
  file.writeUInt16LE(2, 32)
  file.writeUInt16LE(16, 34)
  file.write('data', 36)
  file.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i++) file.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 220) * 3000), 44 + i * 2)
  return file
}

/** A file handler that gives a sound, with the ranges that a media element asks for. */
const giveSound = (seconds: number) => {
  const body = wav(seconds)
  return (route: Route): Promise<void> => {
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? '')
    if (!range) return route.fulfill({ contentType: 'audio/wav', body })
    const from = Number(range[1])
    const to = range[2] ? Number(range[2]) : body.length - 1
    return route.fulfill({
      status: 206,
      contentType: 'audio/wav',
      headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${body.length}` },
      body: body.subarray(from, to + 1),
    })
  }
}

type Cell = [id: string, attrs: Record<string, string>, props: Record<string, unknown>, width?: number]
let env: Live
let page: Page
const PLAYER = '[data-mono="audio-player"]'
/** Renders the players, and waits for the last one. */
const mount = async (cells: Cell[]) => {
  await page.evaluate((c) => (window as unknown as { mount: (c: unknown) => void }).mount(c), cells)
  await page.waitForSelector(`#${cells.at(-1)?.[0]} ${PLAYER}`)
}
const state = (id: string, value: string) => page.waitForSelector(`#${id} ${PLAYER}[data-state="${value}"]`)
const audio = (id: string) =>
  page.locator(`#${id} audio`).evaluate((el) => {
    const a = el as HTMLAudioElement
    return { time: a.currentTime, paused: a.paused, rate: a.playbackRate, length: a.duration }
  })
const waitTime = (id: string, seconds: number) => page.waitForFunction(([i, s]) => (document.querySelector(`#${i} audio`) as HTMLAudioElement).currentTime > (s as number), [id, seconds] as const)

beforeAll(async () => {
  env = await live(ENTRY)
}, 120_000)
afterAll(() => env?.browser.close())

describe('AudioPlayer in Chrome', () => {
  it('audio-player/density: the control is 40 px for pointer and 44 px for touch, and each target is 44 px for touch', async () => {
    page = await env.open({}, { '/a.wav': giveSound(4) })
    await mount([
      ['pointer', { 'data-density': 'pointer' }, { src: '/a.wav', duration: 4 }],
      ['touch', { 'data-density': 'touch' }, { src: '/a.wav', duration: 4 }],
    ])
    const [pointer, touch] = [await box(page, '#pointer [data-part="play"]'), await box(page, '#touch [data-part="play"]')]
    expect([pointer.width, pointer.height, touch.width, touch.height]).toEqual([40, 40, 44, 44])
    for (const id of ['pointer', 'touch']) expect(await iconSize(page.locator(`#${id} [data-part="play"]`))).toEqual([18, 18])
    for (const part of ['waveform', 'speed']) {
      expect(Number.parseFloat(await style(page, `#touch [data-part="${part}"]`, 'height', '::after'))).toBeGreaterThanOrEqual(44)
      expect(Number.parseFloat(await style(page, `#touch [data-part="${part}"]`, 'width', '::after'))).toBeGreaterThanOrEqual(44)
    }
    expect((await box(page, `#pointer ${PLAYER}`)).height).toBe(60)
  })

  it('audio-player/size: the player has the same size when it is ready, when it loads, and when it failed', async () => {
    page = await env.open({}, { '/a.wav': giveSound(4), '/slow.wav': () => undefined })
    const kinds = ['pointer', 'touch'].flatMap((d) => [340, 256].map((width) => ({ d, width, id: `${d}-${width}` })))
    await mount(
      kinds.flatMap(({ d, width, id }): Cell[] => [
        [`ready-${id}`, { 'data-density': d }, { src: '/a.wav', duration: 4 }, width],
        [`slow-${id}`, { 'data-density': d }, { src: '/slow.wav' }, width],
        [`bad-${id}`, { 'data-density': d }, { src: '/none.wav', duration: 4 }, width],
      ]),
    )
    for (const { id } of kinds) {
      await state(`slow-${id}`, 'loading')
      await state(`bad-${id}`, 'failed')
      const { width, height } = await box(page, `#ready-${id} ${PLAYER}`)
      for (const other of ['slow', 'bad']) expect(await box(page, `#${other}-${id} ${PLAYER}`)).toMatchObject({ width, height })
    }
  })

  it('audio-player/waveform: the colors of the theme, and fewer bars in a small player', async () => {
    page = await env.open({}, { '/a.wav': giveSound(4) })
    await mount([
      ['dark', { 'data-theme': 'dark' }, { src: '/a.wav', duration: 4 }, 600],
      ['light', { 'data-theme': 'light' }, { src: '/a.wav', duration: 4 }, 360],
      ['small', {}, { src: '/a.wav', duration: 4 }, 280],
    ])
    for (const id of ['dark', 'light']) await page.locator(`#${id} audio`).evaluate((el) => ((el as HTMLAudioElement).currentTime = 2))
    await page.waitForSelector('#light [data-part="bar"][data-played]')
    const color = (id: string, sel: string) => style(page, `#${id} [data-part="bar"]${sel}`, 'background-color')
    expect([await color('dark', '[data-played]'), await color('dark', ':not([data-played])')]).toEqual(['rgb(245, 245, 245)', 'rgb(72, 72, 72)'])
    expect([await color('light', '[data-played]'), await color('light', ':not([data-played])')]).toEqual(['rgb(10, 10, 10)', 'rgb(196, 196, 196)'])
    const visible = (id: string) => page.locator(`#${id} [data-part="bar"]:visible`).count()
    expect([await visible('dark'), await visible('light'), await visible('small')]).toEqual([72, 36, 18])
    const [bar, area] = [await box(page, '#small [data-part="bar"]'), await box(page, '#small [data-part="waveform"]')]
    expect(bar.width).toBeGreaterThanOrEqual(2)
    expect(area.height).toBe(32)
    // With a text size of 200 %, the other parts are wider. The bars stay in the waveform, and no text is cut.
    await page.locator('#small').evaluate((el) => (el.style.width = '260px'))
    await textSize(page, 200)
    const [last, small, time] = [await page.locator('#small [data-part="bar"]:visible').last().boundingBox(), await box(page, '#small [data-part="waveform"]'), await box(page, '#small [data-part="time"]')]
    expect([await visible('small'), (last?.x ?? 0) + (last?.width ?? 0) <= small.x + small.width, small.x + small.width <= time.x]).toEqual([9, true, true])
    expect(await misfits(page, '#small')).toEqual([])
    // The button of the speed is higher too. At the normal size, it is 28 px high.
    expect((await box(page, '#small [data-part="speed"]')).height).toBeGreaterThan(28)
  })

  it('audio-player/seek: a press and a drag on the waveform move to the time, and the arrow keys continue from there', async () => {
    page = await env.open({}, { '/a.wav': giveSound(40) })
    await mount([['a', {}, { src: '/a.wav', duration: 40 }]])
    await state('a', 'paused')
    const area = await box(page, '#a [data-part="waveform"]')
    const at = (fraction: number) => [area.x + area.width * fraction, area.y + area.height / 2] as const
    await page.mouse.click(...at(0.5))
    expect((await audio('a')).time).toBeCloseTo(20, 0)
    await page.mouse.move(...at(0.25))
    await page.mouse.down()
    await page.mouse.move(...at(0.75), { steps: 4 })
    expect(await page.locator('#a [data-part="time"]').textContent()).toBe('0:30')
    // The element moves at the release, not during the drag.
    expect((await audio('a')).time).toBeCloseTo(20, 0)
    await page.mouse.up()
    expect((await audio('a')).time).toBeCloseTo(30, 0)
    await page.keyboard.press('ArrowRight')
    expect((await audio('a')).time).toBeCloseTo(35, 0)
    // Chrome sends the event ended at the second move to the end of an item that does not play. The item stays at its end.
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('End')
      await page.waitForTimeout(250)
    }
    expect([(await audio('a')).time, await page.locator('#a input').inputValue(), await page.locator('#a [data-part="time"]').textContent()]).toEqual([40, '40', '0:40'])
  })

  it('audio-player/direction: in right-to-left, the control is at the right and the waveform starts at the left', async () => {
    page = await env.open({}, { '/a.wav': giveSound(40) })
    await mount([['a', { dir: 'rtl' }, { src: '/a.wav', duration: 40 }]])
    await state('a', 'paused')
    const [play, area, speed] = [await box(page, '#a [data-part="play"]'), await box(page, '#a [data-part="waveform"]'), await box(page, '#a [data-part="speed"]')]
    expect(play.x).toBeGreaterThan(area.x)
    expect(area.x).toBeGreaterThan(speed.x)
    await page.mouse.click(area.x + area.width * 0.25, area.y + 16)
    expect((await audio('a')).time).toBeCloseTo(10, 0)
    const last = await box(page, '#a [data-part="bar"][data-played] >> nth=-1')
    expect(last.x).toBeLessThan(area.x + area.width * 0.3)
  })

  it('audio-player/one-item: the second item stops the first item; audio-player/no-autoplay: nothing plays before the press', async () => {
    page = await env.open({}, { '/a.wav': giveSound(20), '/b.wav': giveSound(20) })
    await mount([
      ['a', {}, { src: '/a.wav', duration: 20 }],
      ['b', {}, { src: '/b.wav', duration: 20 }],
    ])
    await page.waitForTimeout(300)
    expect([(await audio('a')).paused, (await audio('b')).paused]).toEqual([true, true])
    await page.click('#a [data-part="play"]')
    await waitTime('a', 0.2)
    await page.click('#b [data-part="play"]')
    await waitTime('b', 0.1)
    await state('a', 'paused')
    expect([(await audio('a')).paused, (await audio('b')).paused]).toEqual([true, false])
    expect((await audio('a')).time).toBeGreaterThan(0.2)
  })

  it('audio-player/speed: the speed of the sound changes, and a new load keeps it', async () => {
    page = await env.open({}, { '/a.wav': giveSound(20) })
    await mount([['a', {}, { src: '/a.wav', duration: 20 }]])
    await page.click('#a [data-part="speed"]')
    expect((await audio('a')).rate).toBe(1.5)
    await page.locator('#a audio').evaluate((el) => (el as HTMLAudioElement).load())
    expect((await audio('a')).rate).toBe(1.5)
    await page.click('#a [data-part="speed"]')
    expect((await audio('a')).rate).toBe(2)
  })

  it('audio-player/loading: the spinner shows while the file is slow, and the sound starts when the data is there', async () => {
    const waiting: Route[] = []
    let slow = true
    const sound = giveSound(10)
    page = await env.open({}, { '/a.wav': (route) => (slow ? void waiting.push(route) : sound(route)) })
    await mount([['a', {}, { src: '/a.wav', duration: 10, peaks: undefined }]])
    await page.click('#a [data-part="play"]')
    const line = () => style(page, '#a [data-part="line"]', 'background-color')
    expect(await line()).toBe('rgb(72, 72, 72)')
    // The hover fill is a different color: move the mouse away.
    await page.mouse.move(5, 500)
    await state('a', 'loading')
    // Before the delay of the spinner, the control keeps its icon. Thus a short wait shows no flash.
    expect(await style(page, '#a [data-part="play"] [data-current] > svg', 'visibility')).toBe('visible')
    await page.waitForSelector('#a [data-part="spinner"]:not(.invisible)')
    expect(await style(page, '#a [data-part="play"] [data-current] > svg', 'visibility')).toBe('hidden')
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#a [data-part="play"]') as Element).backgroundColor === 'rgb(37, 37, 37)')
    expect(await line()).toBe('rgb(37, 37, 37)')
    slow = false
    for (const route of waiting) await sound(route)
    await state('a', 'playing')
    await waitTime('a', 0.2)
    expect(await line()).toBe('rgb(72, 72, 72)')
  })

  it('audio-player/failed: Try again loads the item, plays it, and keeps the focus', async () => {
    let bad = true
    const sound = giveSound(10)
    page = await env.open({}, { '/a.wav': (route) => (bad ? route.fulfill({ status: 503, body: '' }) : sound(route)) })
    await mount([['a', {}, { src: '/a.wav', duration: 10 }]])
    await state('a', 'failed')
    expect(await page.locator('#a [role="status"]').innerText()).toBe('Cannot play the audio. Try again.')
    expect(await style(page, `#a ${PLAYER}`, 'background-color')).toBe('rgba(242, 85, 90, 0.14)')
    expect(await longWord(page, '#a [data-part="message"]')).toBe(0)
    expect(await axeFindings(page)).toEqual([])
    bad = false
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await state('a', 'paused')
    await page.keyboard.press('Enter')
    await state('a', 'playing')
    await waitTime('a', 0.1)
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.part)).toBe('play')
  })

  it('audio-player/keyboard: the control and the waveform show the focus ring for the keyboard, not for a press', async () => {
    page = await env.open({}, { '/a.wav': giveSound(10) })
    await mount([['a', {}, { src: '/a.wav', duration: 10 }]])
    await page.keyboard.press('Tab')
    expect(await style(page, '#a [data-part="play"]', 'outline-width')).toBe('2px')
    expect(await style(page, '#a [data-part="play"]', 'outline-color')).toBe('rgb(92, 163, 255)')
    await page.keyboard.press('Tab')
    expect(await style(page, '#a [data-part="waveform"]', 'outline-style')).toBe('solid')
    expect(await style(page, '#a [data-part="waveform"]', 'outline-offset')).toBe('2px')
    await page.mouse.click(5, 500)
    await page.locator('#a [data-part="waveform"]').click()
    expect(await page.evaluate(() => document.activeElement?.getAttribute('type'))).toBe('range')
    expect(await style(page, '#a [data-part="waveform"]', 'outline-style')).toBe('none')
  })

  it('audio-player/end and audio-player/time: a short item ends, and the player goes back to its length', async () => {
    page = await env.open({}, { '/a.wav': giveSound(1.4) })
    await mount([['a', {}, { src: '/a.wav' }]])
    await state('a', 'paused')
    const speed = await box(page, '#a [data-part="speed"]')
    await page.click('#a [data-part="play"]')
    await state('a', 'playing')
    await state('a', 'paused')
    expect(await page.locator('#a [data-part="time"]').textContent()).toBe('0:01')
    expect((await audio('a')).time).toBe(0)
    expect(await box(page, '#a [data-part="speed"]')).toEqual(speed)
  })

  it('audio-player/motion: with reduced motion, a press does not scale the control', async () => {
    page = await env.open({ reducedMotion: true }, { '/a.wav': giveSound(4) })
    await mount([['a', {}, { src: '/a.wav', duration: 4 }]])
    const play = await box(page, '#a [data-part="play"]')
    await page.mouse.move(play.x + 20, play.y + 20)
    await page.mouse.down()
    await page.waitForTimeout(200)
    expect(await box(page, '#a [data-part="play"]')).toEqual(play)
    await page.mouse.move(play.x - 5, play.y - 5)
    await page.mouse.up()
    // The icon of play fades out, and the icon of pause fades in.
    expect(await iconMotion(page.locator('#a [data-part="play"]'))).toEqual([['opacity 100'], ['opacity 100'], []])
  })
})
