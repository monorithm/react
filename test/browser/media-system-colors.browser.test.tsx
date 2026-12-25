// @vitest-environment node
// The colors of the system in the components for media, in the Chrome of the computer. With forced colors (the contrast
// themes of Windows), the browser removes each shadow and each fill of the author. The theme does not change a picture, thus
// the parts on a picture keep their colors. Each test name starts with the id of a clause of the contracts.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Live, live, type LiveOptions, ROOT, SHOW } from './media.live'
import { forceColors, styles } from './navigation'

const ENTRY = `import { createElement as h } from 'react'
import { MISSING, picture } from '${ROOT}/playground/media/samples'
import { sound } from '${ROOT}/playground/media/audio'
import { clip, NO_VIDEO } from '${ROOT}/playground/media/video'
import { AudioPlayer } from '${ROOT}/src/components/audio-player'
import { AudioRecorder } from '${ROOT}/src/components/audio-recorder'
import { DocumentRow } from '${ROOT}/src/components/document-row'
import { DocumentViewer } from '${ROOT}/src/components/document-viewer'
import { FeedAction, FeedVideo } from '${ROOT}/src/components/feed-video'
import { FileUpload } from '${ROOT}/src/components/file-upload'
import { Gallery } from '${ROOT}/src/components/gallery'
import { ImageFrame } from '${ROOT}/src/components/image-frame'
import { VideoPlayer } from '${ROOT}/src/components/video-player'
${SHOW}
const photo = picture(30, 80, 100)
const file = (id, state) => ({ id, name: id + '.jpg', kind: 'image', state, preview: photo, progress: 0.4 })
const parts = {
  audio: () => h(AudioPlayer, { title: 'Note', src: sound(14).src, duration: 14, peaks: Array.from({ length: 36 }, (_, i) => 0.2 + ((i * 7) % 9) / 10) }),
  line: () => h(AudioPlayer, { title: 'Note', src: sound(14).src, duration: 14 }),
  row: () => h(DocumentRow, { name: 'note.pdf', size: 240000, state: 'uploading', uploaded: 96000, onCancel: () => {} }),
  empty: () => h(FileUpload, { label: 'Files', onUpload: () => new Promise(() => {}) }),
  files: () => h(FileUpload, { label: 'Files', onUpload: () => new Promise(() => {}), defaultValue: [file('a', 'ready'), file('b', 'uploading')] }),
  photos: () => h(Gallery, { title: 'Bag', first: true, photos: [30, 90, 150].map((hue) => ({ src: picture(hue, 80, 100) })) }),
  loading: () => h(ImageFrame, { alt: 'Hills' }),
  failed: () => h(ImageFrame, { alt: 'Hills', src: MISSING, first: true }),
  loaded: () => h(ImageFrame, { alt: 'Hills', src: photo, first: true }),
  processing: () => h(ImageFrame, { alt: 'Hills', processing: true }),
  video: () => h(VideoPlayer, { title: 'Film', src: window.film, poster: photo }),
  videoFailed: () => h(VideoPlayer, { title: 'Film', src: NO_VIDEO }),
  postFailed: () => h(FeedVideo, { title: 'Post', src: NO_VIDEO }),
  post: () => h(FeedVideo, { title: 'Post', src: window.film, poster: photo, actions: h(FeedAction, { label: 'Share', icon: h('svg') }) }, 'Text'),
  hold: () => h(AudioRecorder, { mode: 'hold', onSend: () => {} }),
  toggle: () => h(AudioRecorder, { mode: 'toggle', onSend: () => {} }),
  viewer: () => h(DocumentViewer, { name: 'note.pdf', open: true, onOpenChange: () => {}, pages: [{ render: 'Page' }, { render: 'Page' }] }),
}
window.mount = async (ids) => {
  if (ids.some((id) => id === 'video' || id === 'post')) window.film = await clip({ seconds: 4, width: 160, height: 90 })
  show(ids.map((id) => h('div', { id, key: id, style: { width: 480, padding: 8 } }, parts[id]())))
}`

let env: Live
let page: Page

/** Shows the parts with forced colors, and gives the colors of the system. */
async function open(ids: string[], options: LiveOptions = {}) {
  page = await env.open({ reducedMotion: true, ...options })
  await page.evaluate((names) => (window as unknown as { mount: (ids: string[]) => Promise<void> }).mount(names), ids)
  return forceColors(page)
}
const outline = (selector: string) => styles(page, [selector, 'outline-width'], [selector, 'outline-style'], [selector, 'outline-color'])
const border = (selector: string) => styles(page, [selector, 'border-top-width'], [selector, 'border-top-style'], [selector, 'border-top-color'])
const fill = async (selector: string) => (await styles(page, [selector, 'background-color']))[0]

beforeAll(async () => {
  env = await live(ENTRY, ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
}, 120_000)
afterAll(() => env?.browser.close())

describe('The components for media with forced colors in Chrome', () => {
  it('audio-player/forced-colors: an edge shows the surface and the controls, and the played part has the highlight color', async () => {
    const system = await open(['audio', 'line'])
    expect(await outline('#audio [data-mono="audio-player"]')).toEqual(['1px', 'solid', system.CanvasText])
    expect(await outline('#audio [data-part="play"]')).toEqual(['1px', 'solid', system.ButtonText])
    expect(await outline('#audio [data-part="speed"]')).toEqual(['1px', 'solid', system.ButtonText])
    for (const slider of await page.locator('input[type="range"]').all()) await slider.fill('7')
    expect(await Promise.all(['#audio [data-part="bar"][data-played]', '#audio [data-part="bar"]:not([data-played])'].map(fill))).toEqual([system.Highlight, system.CanvasText])
    expect(await Promise.all(['#line [data-part="line-played"]', '#line [data-part="line"]'].map(fill))).toEqual([system.Highlight, system.CanvasText])
    // The focus ring takes the place of the edge.
    await page.locator('#audio [data-part="speed"]').focus()
    await page.keyboard.press('Shift')
    expect((await outline('#audio [data-part="speed"]')).slice(0, 2)).toEqual(['2px', 'solid'])
  })

  it('document-row/forced-colors: an edge shows the page and the track, and the bar has the highlight color', async () => {
    const system = await open(['row'])
    expect(await outline('#row [data-part="page"]')).toEqual(['1px', 'solid', system.CanvasText])
    expect(await outline('#row [data-part="bar"]')).toEqual(['1px', 'solid', system.CanvasText])
    expect(await fill('#row [data-part="bar"] > *')).toBe(system.Highlight)
  })

  it('file-upload/forced-colors: an edge shows the places and the files; the highlight color shows the bar, the file that moves, and the place below the files of the user', async () => {
    const system = await open(['empty', 'files'])
    const [area, add, tile] = ['#empty [data-part="area"]', '#files [data-part="add"]', '#files [data-tile="a"] [data-part="handle"]']
    expect(await outline(area)).toEqual(['1px', 'solid', system.CanvasText])
    expect(await outline(add)).toEqual(['1px', 'solid', system.ButtonText])
    expect(await border(tile)).toEqual(['1px', 'solid', system.CanvasText])
    expect([await outline('#files [data-part="bar"]'), await fill('#files [data-part="bar"] > *')]).toEqual([['1px', 'solid', system.CanvasText], system.Highlight])
    // The label on the first photo keeps its colors.
    expect(await page.locator('#files [data-part="cover"]').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(255, 255, 255)')
    await page.locator(tile).focus()
    await page.keyboard.press('Enter')
    // The focus ring shows together with the sign of the file that moves.
    expect([await border(tile), (await outline(tile)).slice(0, 2)]).toEqual([['2px', 'solid', system.Highlight], ['2px', 'solid']])
    // The component sets this attribute while the user holds files above it.
    await page.evaluate(() => document.querySelectorAll('[data-mono="file-upload"]').forEach((el) => el.setAttribute('data-over', '')))
    expect([await outline(area), await outline(add)]).toEqual([['2px', 'solid', system.Highlight], ['2px', 'solid', system.Highlight]])
  })

  it('gallery/forced-colors: a border shows the current thumbnail, and the controls on the photo keep their colors', async () => {
    const system = await open(['photos'])
    expect(await border('#photos [data-part="thumbnail"][aria-current="true"]')).toEqual(['2px', 'solid', system.Highlight])
    expect(await border('#photos [data-part="thumbnail"]:not([aria-current="true"])')).toEqual(['1px', 'solid', system.ButtonText])
    expect(await outline('#photos [data-part="frame"]')).toEqual(['1px', 'solid', system.CanvasText])
    const [expand, counter] = ['#photos [data-part="expand"]', '#photos [data-part="counter"]']
    const colors = () => styles(page, [expand, 'color'], [expand, 'background-color'], [counter, 'color'], [counter, 'background-color'])
    const forced = await colors()
    await page.emulateMedia({ forcedColors: 'none' })
    expect(forced).toEqual(await colors())
    await page.setViewportSize({ width: 400, height: 760 })
    await page.emulateMedia({ forcedColors: 'active' })
    expect(await Promise.all(['#photos [data-part="dots"] > [data-current]', '#photos [data-part="dots"] > :not([data-current])'].map(fill))).toEqual([system.Highlight, system.CanvasText])
  })

  it('image-frame/forced-colors: an edge shows a frame with no image, and an image has no edge', async () => {
    const system = await open(['loading', 'failed', 'loaded', 'processing'])
    await page.locator('#failed [data-state="failed"]').waitFor()
    await page.locator('#loaded [data-state="loaded"]').waitFor()
    expect(await outline('#loading [data-part="shape"]')).toEqual(['1px', 'solid', system.GrayText])
    // The shape has the radius of the frame, thus the frame does not cut the corners of the edge.
    expect(await styles(page, ['#loading [data-part="shape"]', 'border-top-left-radius'])).toEqual(await styles(page, ['#loading [data-mono="image-frame"]', 'border-top-left-radius']))
    for (const id of ['failed', 'processing']) expect(await outline(`#${id} [data-mono="image-frame"]`)).toEqual(['1px', 'solid', system.ButtonText])
    expect((await outline('#loaded [data-mono="image-frame"]'))[1]).toBe('none')
  })

  it('video-player/forced-colors: the controls on the picture keep their colors and their shade; an edge shows the player, and a message has the colors of the system', async () => {
    const system = await open(['video', 'videoFailed'])
    await page.locator('#video [data-part="bar"]').waitFor()
    const [play, bar, knob] = ['#video [data-part="play"]', '#video [data-part="bar"]', '#video [data-part="knob"]']
    const colors = () => styles(page, [play, 'color'], [bar, 'background-image'], [knob, 'background-color'], ['#video [data-part="time"]', 'color'])
    const forced = await colors()
    expect(await outline('#video [data-mono="video-player"]')).toEqual(['1px', 'solid', system.CanvasText])
    await page.locator('#videoFailed [data-part="failure"]').waitFor()
    expect(await styles(page, ['#videoFailed [data-part="failure"]', 'color'], ['#videoFailed button', 'border-top-style'], ['#videoFailed button', 'border-top-color'])).toEqual([system.CanvasText, 'solid', system.ButtonText])
    await page.emulateMedia({ forcedColors: 'none' })
    expect(forced).toEqual(await colors())
    expect(forced[1]).toContain('linear-gradient')
  })

  it('feed-video/forced-colors: the parts on the picture keep their colors, and the actions next to it have the colors of the system', async () => {
    // The sound shows only while the video plays, and with reduced motion it does not start.
    const system = await open(['post'], { reducedMotion: false })
    const [sound, action] = ['#post [data-part="sound"]', '#post [data-part="action"] button']
    await page.locator(sound).waitFor()
    const colors = () => styles(page, [sound, 'color'], ['#post [data-part="top"]', 'background-image'], ['#post [data-part="progress"] > *', 'background-color'])
    const forced = await colors()
    // The color of a button changes in 150 ms.
    const color = () => styles(page, [action, 'color'])
    await expect.poll(color).toEqual([system.ButtonText])
    await page.emulateMedia({ forcedColors: 'none' })
    expect(forced).toEqual(await colors())
    // On a phone, the actions are on the picture.
    await page.setViewportSize({ width: 390, height: 760 })
    const onPicture = await styles(page, ['#post [data-part="picture"]', 'color'])
    await expect.poll(color).toEqual(onPicture)
    await page.emulateMedia({ forcedColors: 'active' })
    await page.waitForTimeout(200)
    expect(await color()).toEqual(onPicture)
    // The shade of a video that failed covers the picture.
    await open(['postFailed'], { reducedMotion: false })
    const [failure, retry] = ['#postFailed [data-part="failure"]', '#postFailed [data-part="failure"] button']
    await page.locator(failure).waitFor()
    expect(await styles(page, [failure, 'color'], [retry, 'border-top-style'], [retry, 'border-top-color'])).toEqual([system.CanvasText, 'solid', system.ButtonText])
  })

  it('audio-recorder/forced-colors: an edge shows the microphone and the recording, and the highlight color tells that it records', async () => {
    const system = await open(['hold', 'toggle'])
    const [row, microphone] = ['#hold [data-mono="audio-recorder"]', '#hold [data-part="microphone"]']
    expect([(await outline(row))[1], await outline(microphone), await border('#toggle button')]).toEqual(['none', ['1px', 'solid', system.ButtonText], ['1px', 'solid', system.ButtonText]])
    const box = await page.locator(microphone).boundingBox()
    await page.mouse.move((box?.x ?? 0) + 20, (box?.y ?? 0) + 20)
    await page.mouse.down()
    await page.locator(`${row}[data-state="recording"]`).waitFor()
    expect(await outline(row)).toEqual(['1px', 'solid', system.CanvasText])
    // The colors change in 150 ms.
    await expect.poll(() => styles(page, [microphone, 'background-color'], [microphone, 'color'])).toEqual([system.Highlight, system.HighlightText])
    expect(await fill('#hold [data-part="dot"]')).toBe(system.CanvasText)
    await page.mouse.up()
  })

  it('document-viewer/forced-colors: an edge shows the viewer and each page', async () => {
    const system = await open(['viewer'])
    await page.locator('[role="dialog"]').waitFor()
    expect(await outline('[role="dialog"]')).toEqual(['1px', 'solid', system.CanvasText])
    expect(await outline('[role="dialog"] [data-part="page"]')).toEqual(['1px', 'solid', system.CanvasText])
    // The ring of the area has two colors, because the theme does not change the image of a page.
    const ring = (property: string) => page.locator('[data-part="pages"] >> xpath=..').evaluate((el, p) => getComputedStyle(el, '::after').getPropertyValue(p), property)
    await page.locator('[data-part="pages"]').focus()
    await page.keyboard.press('Shift')
    // The ground of the system.
    const canvas = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.backgroundColor = 'Canvas'
      const color = getComputedStyle(probe).backgroundColor
      probe.remove()
      return color
    })
    expect([await ring('outline-color'), (await ring('box-shadow')).includes(`${canvas} 0px 0px 0px 4px inset`)]).toEqual([system.CanvasText, true])
    // In a narrow window, the counter is above a page.
    await page.setViewportSize({ width: 390, height: 760 })
    const counter = '[role="dialog"] [data-part="counter"]'
    await expect.poll(async () => [await outline(counter), await fill(counter)]).toEqual([['1px', 'solid', system.CanvasText], canvas])
  })
})
