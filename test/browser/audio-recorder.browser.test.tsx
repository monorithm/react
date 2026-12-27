// @vitest-environment node
// The browser test of the Audio recorder: the real CSS and real recordings in the Chrome of the computer. Chrome gives
// a simulated microphone that beeps, and the test sends real touch events. Each test name starts with the id of a
// clause of ir/contracts/audio-recorder.json.
import type { CDPSession, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { lowTexts } from './contrast'
import { box, style } from './harness'
import { misfits } from './fits'
import { axeFindings, type Live, live, type LiveOptions, longWord, ROOT, SHOW, textSize } from './media.live'

const ENTRY = `
import { createElement as h } from 'react'
import { AudioRecorder } from '${ROOT}/src/components/audio-recorder'
import { takePlayback } from '${ROOT}/src/components/audio-player/audio-player.exclusive'
${SHOW}
window.log = []
window.sent = []
window.streams = []
window.takePlayback = takePlayback
const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
navigator.mediaDevices.getUserMedia = async (options) => {
  log.push('ask')
  if (window.refuse) throw new DOMException('', window.refuse)
  const stream = await ask(options)
  streams.push(stream)
  return stream
}
const cell = (id, attrs, { field, high, ...props } = {}, width = 344) =>
  h('div', { id, key: id, style: { width, padding: 8 }, ...attrs }, h(AudioRecorder, {
    locale: 'en',
    onStart: () => log.push('start'),
    onCancel: () => log.push('cancel'),
    onError: (reason) => log.push(reason),
    onSend: (recording) => { log.push('send'); sent.push(recording) },
    field: field ? h(high ? 'textarea' : 'input', { 'aria-label': 'Message', defaultValue: field, style: { display: 'block', width: '100%', height: high ?? 40, color: 'var(--mono-color-role-fg)', background: 'var(--mono-color-role-surface)' } }) : undefined,
    ...props,
  }))
window.mount = (cells) => show(cells.map((c) => cell(...c)))
/** The sound of the last file: its real length and its loudest value. */
window.sound = async () => {
  const { blob, duration, type } = sent.at(-1)
  const data = await new AudioContext().decodeAudioData(await blob.arrayBuffer())
  return { type, size: blob.size, duration, length: data.duration, top: data.getChannelData(0).reduce((top, sample) => Math.max(top, Math.abs(sample)), 0) }
}
`

type Cell = [id: string, attrs: Record<string, string>, props?: Record<string, unknown>, width?: number]
interface Tools {
  log: string[]
  streams: MediaStream[]
  refuse?: string
  mount: (cells: unknown) => void
  sound: () => Promise<{ type: string; size: number; duration: number; length: number; top: number }>
  takePlayback: (media: unknown) => void
}
const PHONE: LiveOptions = { touch: true, viewport: { width: 360, height: 640 } }
const RECORDER = '[data-mono="audio-recorder"]'
const MIC = '[data-part="microphone"]'
/** The raised fill of the dark theme. */
const RAISED = 'rgb(30, 30, 30)'

let env: Live
let page: Page
let cdp: CDPSession

async function open(cells: Cell[], options: LiveOptions = {}) {
  page = await env.open(options)
  cdp = await page.context().newCDPSession(page)
  // A phone gives a page with no viewport tag a width of 980 px.
  await page.evaluate(() => document.head.append(Object.assign(document.createElement('meta'), { name: 'viewport', content: 'width=device-width, initial-scale=1' })))
  await page.evaluate((c) => (window as unknown as Tools).mount(c), cells)
  await page.waitForSelector(RECORDER)
}
const log = () => page.evaluate(() => (window as unknown as Tools).log)
const state = (id: string, value: string) => page.waitForSelector(`#${id} ${RECORDER}[data-state="${value}"]`)
/** The number of microphone tracks that still record. */
const liveTracks = () => page.evaluate(() => (window as unknown as Tools).streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length)
const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, radiusX: 12, radiusY: 12, force: 0.5 }] })
/** The center of the microphone of a cell. */
const center = async (id: string) => {
  const { x, y, width, height } = await box(page, `#${id} ${MIC}`)
  return [x + width / 2, y + height / 2] as const
}
/** The part of a cell is in its row: no text goes out of it. */
const inside = async (id: string, sel: string) => {
  const [a, b] = [await box(page, `#${id} ${sel}`), await box(page, `#${id} ${RECORDER}`)]
  return a.x >= b.x && a.x + a.width <= b.x + b.width + 0.5
}

beforeAll(async () => {
  env = await live(ENTRY, ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
}, 120_000)
afterAll(() => env?.browser.close())

describe('AudioRecorder in Chrome', () => {
  it('audio-recorder/toggle, permission, and microphone-off: a file with real sound, and the microphone goes off', async () => {
    await open([['a', {}]])
    await page.waitForTimeout(200)
    expect(await log()).toEqual([])
    await page.click('#a button')
    await state('a', 'recording')
    expect(await liveTracks()).toBe(1)
    await page.waitForTimeout(2200)
    await page.click('#a button >> text=Stop and send')
    await state('a', 'idle')
    expect(await log()).toEqual(['ask', 'start', 'send'])
    expect(await liveTracks()).toBe(0)
    const sound = await page.evaluate(() => (window as unknown as Tools).sound())
    expect(sound.type).toMatch(/^audio\/(mp4|webm|ogg)/)
    expect(Math.abs(sound.length - sound.duration)).toBeLessThan(0.4)
    expect(sound.top).toBeGreaterThan(0.05)
  })

  it('audio-recorder/hold: on a phone, the finger records and a release sends', async () => {
    await open([['a', { 'data-density': 'touch' }]], PHONE)
    expect(await page.locator(`#a ${RECORDER}`).getAttribute('data-form')).toBe('hold')
    const [x, y] = await center('a')
    await touch('touchStart', x, y)
    await state('a', 'recording')
    // Longer than the long press of the system.
    await page.waitForTimeout(1300)
    expect(await log()).toEqual(['ask', 'start'])
    await touch('touchEnd')
    await state('a', 'idle')
    await page.waitForTimeout(200)
    expect(await log()).toEqual(['ask', 'start', 'send'])
    expect(await liveTracks()).toBe(0)
  })

  it('audio-recorder/short: a tap on a phone sends nothing and shows the hint', async () => {
    await open([['a', { 'data-density': 'touch' }]], PHONE)
    await page.touchscreen.tap(...(await center('a')))
    await state('a', 'hint')
    await page.waitForTimeout(300)
    expect((await log()).filter((entry) => entry === 'send' || entry === 'ask')).toEqual(['ask'])
    expect(await page.locator('#a [data-part="message"]').innerText()).toBe('Hold to record. Release to send.')
    expect(await liveTracks()).toBe(0)
  })

  it('audio-recorder/slide-cancel and motion: the text follows the finger, and past 96 px a release cancels, in the two directions', async () => {
    for (const [dir, side] of [['ltr', -1], ['rtl', 1]] as const) {
      await open([['a', { 'data-density': 'touch', dir }]], { ...PHONE, reducedMotion: dir === 'rtl' })
      const [x, y] = await center('a')
      await touch('touchStart', x, y)
      await state('a', 'recording')
      const rest = await box(page, '#a [data-part="slide"]')
      await touch('touchMove', x + 40 * side, y)
      expect((await box(page, '#a [data-part="slide"]')).x - rest.x).toBeCloseTo(40 * side, 0)
      await touch('touchMove', x + 100 * side, y)
      await page.waitForSelector('#a [data-part="slide"][data-armed]')
      expect(await page.locator('#a [data-part="slide"]').innerText()).toBe('Release to cancel')
      expect(await inside('a', '[data-part="slide"]')).toBe(true)
      await touch('touchEnd')
      await state('a', 'idle')
      expect(await log()).toEqual(['ask', 'start', 'cancel'])
    }
  })

  it('audio-recorder/slide-cancel: the text has a contrast of 4.5 to 1 or more at each distance of the finger', async () => {
    for (const theme of ['light', 'dark']) {
      await open([['a', { 'data-density': 'touch', 'data-theme': theme }]], PHONE)
      await page.addStyleTag({ content: '[data-theme]{background:var(--mono-color-role-bg)}' })
      const [x, y] = await center('a')
      await touch('touchStart', x, y)
      await state('a', 'recording')
      for (const distance of [0, 40, 80, 95, 100]) {
        await touch('touchMove', x - distance, y)
        expect(await lowTexts(page.locator('#a [data-part="slide"]')), `${theme} ${distance}`).toEqual({ texts: 1, low: [] })
      }
      await touch('touchEnd')
      await state('a', 'idle')
    }
  })

  it('audio-recorder/density: the microphone is 52 px, and the start changes neither the height nor its position', async () => {
    await open([['a', { 'data-density': 'touch' }]], PHONE)
    const [row, mic] = [await box(page, `#a ${RECORDER}`), await box(page, `#a ${MIC}`)]
    expect([mic.width, mic.height, row.height]).toEqual([52, 52, 68])
    const [x, y] = await center('a')
    await touch('touchStart', x, y)
    await state('a', 'recording')
    await page.waitForTimeout(200)
    const next = await box(page, `#a ${RECORDER}`)
    // The full width of the cell, less its padding.
    expect([next.height, next.width, next.x + next.width]).toEqual([68, 344 - 2 * 8, row.x + row.width])
    expect(await box(page, `#a ${MIC}`)).toEqual(mic)
    // With a text size of 200 %, no text is cut, and the parts stay in the row.
    await textSize(page, 200)
    expect([await misfits(page, '#a'), await inside('a', '[data-part="slide"]'), await inside('a', '[role="timer"]'), await inside('a', MIC)]).toEqual([[], true, true, true])
    await touch('touchEnd')
    // A field that is higher than the microphone goes away, and the row keeps its height.
    await open([['b', { 'data-density': 'touch' }, { field: 'Hello, my draft', high: 104.5 }]], PHONE)
    const both = async () => ({ row: await box(page, `#b ${RECORDER}`), mic: await box(page, `#b ${MIC}`) })
    const rest = await both()
    expect(rest.row.height).toBe(120.5)
    await touch('touchStart', ...(await center('b')))
    await state('b', 'recording')
    expect(await both()).toEqual(rest)
    await touch('touchEnd')
  })

  it('audio-recorder/density: the toggle form keeps its height, and each target is 44 px for touch', async () => {
    await open([
      ['pointer', { 'data-density': 'pointer' }],
      ['touch', { 'data-density': 'touch' }],
      ['small', { 'data-density': 'touch' }, {}, 256],
      ['field', { 'data-density': 'touch' }, { field: 'Hello, my draft', high: 100 }],
    ])
    for (const [id, height, target] of [['pointer', 44, 24], ['touch', 52, 44]] as const) {
      expect((await box(page, `#${id} ${RECORDER}`)).height).toBe(height)
      await page.click(`#${id} button`)
      await state(id, 'recording')
      expect((await box(page, `#${id} ${RECORDER}`)).height).toBe(height)
      for (const name of ['Cancel', 'Stop and send']) {
        const button = await page.locator(`#${id} button`, { hasText: name }).evaluate((el) => {
          const after = getComputedStyle(el, '::after')
          return [Number.parseFloat(after.width), Number.parseFloat(after.height)]
        })
        expect(Math.min(...button)).toBeGreaterThanOrEqual(target)
      }
      await page.locator(`#${id} button`, { hasText: 'Cancel' }).click()
      await state(id, 'idle')
    }
    // Also with a field, which goes away during the recording.
    const rest = await box(page, `#field ${RECORDER}`)
    await page.click('#field button')
    await state('field', 'recording')
    expect([rest.height, await box(page, `#field ${RECORDER}`)]).toEqual([116, rest])
    // After the recording, the field gives the height again.
    await page.locator('#field button', { hasText: 'Cancel' }).click()
    await state('field', 'idle')
    await page.locator('#field textarea').evaluate((el) => (el.style.height = '60px'))
    expect((await box(page, `#field ${RECORDER}`)).height).toBe(rest.height - 40)
    // The space for the time and the controls is too small: the controls go below the time, and each part stays complete.
    await page.click('#small button')
    await state('small', 'recording')
    const [time, stop] = [await box(page, '#small [role="timer"]'), await box(page, '#small button >> nth=1')]
    expect(stop.y).toBeGreaterThanOrEqual(time.y + time.height)
    for (const sel of ['[role="timer"]', 'button >> nth=0', 'button >> nth=1']) expect(await inside('small', sel)).toBe(true)
    expect(await axeFindings(page)).toEqual([])
    await textSize(page, 200)
    for (const sel of ['[role="timer"]', 'button >> nth=0', 'button >> nth=1']) expect([sel, await inside('small', sel)]).toEqual([sel, true])
    expect(await misfits(page, '#small')).toEqual([])
  })

  it('audio-recorder/keyboard: Enter starts the two controls in the hold form, a held key does not stop, and Escape cancels', async () => {
    await open([['a', {}, { mode: 'hold' }]])
    await page.keyboard.press('Tab')
    expect(await style(page, `#a ${MIC}`, 'outline-style')).toBe('solid')
    expect(await style(page, `#a ${MIC}`, 'outline-color')).toBe('rgb(92, 163, 255)')
    await page.keyboard.down('Enter')
    await state('a', 'recording')
    const focused = () => page.evaluate(() => document.activeElement?.textContent)
    expect(await focused()).toBe('Stop and send')
    await page.waitForTimeout(600)
    // The key is still down: the browser repeats it on the control that has the focus.
    await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    await page.waitForTimeout(100)
    expect(await log()).toEqual(['ask', 'start'])
    await page.keyboard.press('Escape')
    await state('a', 'idle')
    expect(await log()).toEqual(['ask', 'start', 'cancel'])
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Record audio')
  })

  it('audio-recorder/error: the text wraps in a small row, the fill is danger-soft, and the next press records', async () => {
    await open([['a', { 'data-density': 'touch' }]], { ...PHONE, viewport: { width: 320, height: 640 } })
    await page.evaluate(() => {
      Object.assign(window, { refuse: 'NotAllowedError' })
      ;(document.getElementById('a') as HTMLElement).style.width = '304px'
    })
    const [x, y] = await center('a')
    await touch('touchStart', x, y)
    await state('a', 'error')
    await touch('touchEnd')
    expect(await page.locator('#a [data-part="message"]').innerText()).toContain('Allow it in the settings')
    expect(await style(page, `#a ${RECORDER}`, 'background-color')).toBe('rgba(242, 85, 90, 0.14)')
    expect([await inside('a', '[data-part="message"]'), await inside('a', MIC)]).toEqual([true, true])
    expect(await longWord(page, '#a [data-part="message"]')).toBe(0)
    // With no field, the text and the microphone are on one line.
    const [error, mic] = [await box(page, '#a [data-part="message"]'), await box(page, `#a ${MIC}`)]
    expect([error.x + error.width <= mic.x, error.y < mic.y + mic.height, mic.y < error.y + error.height]).toEqual([true, true, true])
    await textSize(page, 200)
    expect([await misfits(page, '#a'), await inside('a', '[data-part="message"]'), await inside('a', MIC)]).toEqual([[], true, true])
    await textSize(page, 100)
    await page.evaluate(() => Object.assign(window, { refuse: undefined }))
    await touch('touchStart', ...(await center('a')))
    await state('a', 'recording')
    await touch('touchEnd')
    // With a message field, the text is above the row, and the row does not change.
    await open([['b', { 'data-density': 'touch' }, { field: 'Hello, my draft' }]], PHONE)
    await page.locator('#b input').focus()
    await page.keyboard.type('.')
    /** The sizes of the field and of the microphone, and their distance to the bottom edge of the recorder. */
    const row = async () => {
      const [all, field, mic] = [await box(page, `#b ${RECORDER}`), await box(page, '#b input'), await box(page, `#b ${MIC}`)]
      const bottom = all.y + all.height
      return [field.width, field.height, bottom - field.y, mic.width, mic.x, bottom - mic.y, all.width]
    }
    const before = await row()
    expect(before[0]).toBeGreaterThan(200)
    // The text above the row has its fill, and the row with the field has none.
    const fills = async () => [await style(page, `#b ${RECORDER}`, 'background-color'), await style(page, '#b [data-part="message"]', 'background-color')]
    await touch('touchStart', ...(await center('b')))
    await touch('touchEnd')
    await state('b', 'hint')
    expect([await row(), await fills(), await inside('b', '[data-part="message"]')]).toEqual([before, ['rgba(0, 0, 0, 0)', RAISED], true])
    expect([await style(page, '#b [data-part="message"]', 'border-top-left-radius'), await style(page, '#b [data-part="message"]', 'padding-top')]).toEqual(['10px', '8px'])
    await page.evaluate(() => Object.assign(window, { refuse: 'NotAllowedError' }))
    await touch('touchStart', ...(await center('b')))
    await state('b', 'error')
    await touch('touchEnd')
    expect(await row()).toEqual(before)
    // The text moved the microphone away from the finger, and the field keeps the focus.
    const focused = () => page.evaluate(() => document.activeElement?.tagName)
    expect(await focused()).toBe('INPUT')
    const [text, field] = [await box(page, '#b [data-part="message"]'), await box(page, '#b input')]
    expect([text.y + text.height <= field.y, await inside('b', '[data-part="message"]')]).toEqual([true, true])
    expect(await fills()).toEqual(['rgba(0, 0, 0, 0)', 'rgba(242, 85, 90, 0.14)'])
    // The focus goes from the field to the microphone. A finger shows no focus ring, also after the user typed a text.
    await page.evaluate(() => Object.assign(window, { refuse: undefined }))
    await touch('touchStart', ...(await center('b')))
    await state('b', 'recording')
    expect([await focused(), await page.locator(`#b ${MIC}`).evaluate((el) => el.matches(':focus-visible'))]).toEqual(['BUTTON', false])
    await touch('touchEnd')
  })

  it('audio-recorder/limit: the recording stops at the maximum length, and a small row has the text and the controls', async () => {
    await open([['a', { 'data-density': 'touch' }, { mode: 'toggle', maxDuration: 1 }]], PHONE)
    await page.click('#a button')
    await page.waitForSelector('#a [data-part="stopped"]')
    expect(await liveTracks()).toBe(0)
    expect(await page.locator('#a [role="timer"]').innerText()).toBe('0:01')
    for (const sel of ['[data-part="stopped"]', 'button >> nth=0', 'button >> nth=1']) expect(await inside('a', sel)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    expect(await log()).toEqual(['ask', 'start'])
    await page.locator('#a button', { hasText: 'Stop and send' }).click()
    await state('a', 'idle')
    expect((await page.evaluate(() => (window as unknown as Tools).sound())).length).toBeCloseTo(1, 0)
  })

  it('audio-recorder/interrupted: when the system takes the touch, the two controls show and the recording continues', async () => {
    await open([['a', { 'data-density': 'touch' }]], PHONE)
    await touch('touchStart', ...(await center('a')))
    await state('a', 'recording')
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await page.waitForSelector('#a button >> text=Stop and send')
    expect(await liveTracks()).toBe(1)
    expect((await box(page, `#a ${RECORDER}`)).height).toBe(68)
    for (const sel of ['button >> nth=0', 'button >> nth=1']) expect(await inside('a', sel)).toBe(true)
    await page.waitForTimeout(700)
    await page.locator('#a button', { hasText: 'Stop and send' }).tap()
    await state('a', 'idle')
    expect(await log()).toEqual(['ask', 'start', 'send'])
  })

  it('audio-recorder/motion: a press scales the microphone at rest, not during a recording and not with reduced motion', async () => {
    for (const reducedMotion of [false, true]) {
      await open([['a', {}, { mode: 'hold' }]], { reducedMotion })
      // The answer never comes: the microphone stays in its pressed state.
      await page.evaluate(() => {
        navigator.mediaDevices.getUserMedia = () => new Promise(() => {})
      })
      const rest = await box(page, `#a ${MIC}`)
      await page.mouse.move(...(await center('a')))
      await page.mouse.down()
      await page.waitForTimeout(250)
      const pressed = await box(page, `#a ${MIC}`)
      expect(pressed.width < rest.width).toBe(!reducedMotion)
      await page.mouse.up()
    }
  })

  it('audio-recorder/playback and the two themes: the sound that plays stops, and the parts have the colors of the theme', async () => {
    await open([
      ['dark', { 'data-theme': 'dark' }, { mode: 'hold' }],
      ['light', { 'data-theme': 'light' }, { mode: 'hold' }],
    ])
    await page.evaluate(() => {
      const { takePlayback, log } = window as unknown as Tools
      const media = { paused: false, pause: () => (log.push('pause'), (media.paused = true)) }
      takePlayback(media)
    })
    const danger = { dark: 'rgb(242, 85, 90)', light: 'rgb(217, 58, 64)' }
    for (const id of ['dark', 'light'] as const) {
      await page.mouse.move(...(await center(id)))
      await page.mouse.down()
      await state(id, 'recording')
      await page.waitForTimeout(250)
      expect(await style(page, `#${id} [data-part="dot"]`, 'background-color')).toBe(danger[id])
      expect(await style(page, `#${id} ${MIC}`, 'background-color')).toBe(danger[id])
      expect(await style(page, `#${id} ${MIC}`, 'color')).toBe('rgb(255, 255, 255)')
      expect(await style(page, `#${id} ${MIC}`, 'box-shadow')).toContain('0px 0px 0px 6px')
      await page.mouse.up()
      await state(id, 'hint')
    }
    expect((await log()).filter((entry) => entry === 'pause')).toEqual(['pause'])
  })
})
