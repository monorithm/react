// @vitest-environment node
// The browser test of the Feed video: real videos that code makes, in a real feed, with the scroll and the touches of the
// Chrome of the computer. Each test name starts with the id of a clause of ir/contracts/feed-video.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { axeFindings, giveImage, iconMotion, iconSize, live, type Live, type LiveOptions, longWord, ROOT, SHOW, textSize } from './media.live'

const ENTRY = `import { createElement as h, useState } from 'react'
import { clip } from '${ROOT}/playground/media/video'
import { IconSave, IconSaveFilled, IconShare } from '${ROOT}/src/icons'
import { FeedAction, FeedVideo, VideoFeed } from '${ROOT}/src/components/feed-video'
import { SegmentedControl } from '${ROOT}/src/components/segmented-control'
${SHOW}
function Save() {
  const [saved, setSaved] = useState(false)
  return h(FeedAction, { label: 'Save, 12 saves', icon: h(IconSave), pressedIcon: h(IconSaveFilled), pressed: saved, count: '12', onClick: () => setSaved(!saved) })
}
const rail = [h(Save, { key: 1 }), h(FeedAction, { key: 2, label: 'Share', icon: h(IconShare) })]
window.film = async () => Array.from(new Uint8Array(await (await fetch(await clip({ seconds: 6, width: 90, height: 160 }))).arrayBuffer()))
const tabs = h(SegmentedControl, { label: 'Feed', segments: [{ value: 'a', label: 'Following' }, { value: 'b', label: 'For you' }], defaultValue: 'b' })
const fields = ['select', 'textarea', 'summary'].map((type) => type === 'summary'
  ? h('details', { key: type }, h('summary', null, 'More'), 'Two colors') : h(type, { key: type, 'aria-label': type }, type === 'select' ? h('option', null, 'Small') : undefined))
window.mount = ({ count = 3, bad, alone, over, long, control, ...props }) => {
  const posts = Array.from({ length: count }, (_, i) => h(FeedVideo, {
    key: i, src: i === bad ? '/none.webm' : '/film.webm?' + i, title: 'Post ' + (i + 1), poster: '/poster.svg', heading: control ? tabs : 'For you', locale: 'en',
    actions: i === 2 ? undefined : rail, children: [h('span', { key: 1, 'data-part': 'text' }, 'New bags are available. '.repeat(long ? 90 : 1)), control ? h('div', { key: 2 }, fields) : null], ...props }))
  const list = h(VideoFeed, { label: 'For you' }, posts)
  // The feed over a page that has a video.
  const below = () => h('div', null, h(FeedVideo, { src: '/film.webm?below', title: 'Below', locale: 'en' }), h('div', { style: { position: 'fixed', inset: 0 } }, list))
  show(alone ? posts : over ? below() : list)
}`

const WIDE: LiveOptions = { viewport: { width: 1024, height: 700 } }
const PHONE: LiveOptions = { viewport: { width: 390, height: 760 }, touch: true }

let env: Live
let page: Page
/** The file of the video, the number of requests for it, and the posts that asked for it. */
let film: Buffer
let requests = 0
let asked = new Set<string>()

const open = async (options: LiveOptions, props: object = {}, attrs: Record<string, string> = {}) => {
  page = await env.open(options, {
    '/poster.svg': giveImage('#fff', 540, 960),
    '/film.webm': (route) => {
      requests += 1
      asked.add(new URL(route.request().url()).search)
      return route.fulfill({ contentType: 'video/webm', body: film })
    },
  })
  requests = 0
  asked = new Set()
  await page.evaluate(
    ([p, a]) => {
      for (const [key, value] of Object.entries(a)) document.documentElement.setAttribute(key, value)
      ;(document.getElementById('app') as HTMLElement).style.height = '100vh'
      ;(window as unknown as { mount: (props: object) => void }).mount(p)
    },
    [props, attrs] as const,
  )
  await page.locator('[data-mono="feed-video"]').first().waitFor()
}
const post = (n: number) => page.locator('[data-mono="feed-video"]').nth(n - 1)
const part = (name: string, n = 1) => post(n).locator(`[data-part="${name}"]`).first()
const states = () => page.locator('[data-mono="feed-video"]').evaluateAll((all) => all.map((el) => el.getAttribute('data-state')))
const box = async (name: string, n = 1) => {
  const b = await part(name, n).boundingBox()
  if (!b) throw new Error(`No ${name}`)
  return b
}
const css = (name: string, property: string, n = 1) => part(name, n).evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property)
const video = (n = 1) =>
  post(n)
    .locator('video')
    .evaluate((el) => ({ paused: (el as HTMLVideoElement).paused, muted: (el as HTMLVideoElement).muted, time: (el as HTMLVideoElement).currentTime }))

beforeAll(async () => {
  env = await live(ENTRY)
  page = await env.open()
  film = Buffer.from(await page.evaluate(() => (window as unknown as { film: () => Promise<number[]> }).film()))
}, 120_000)
afterAll(() => env?.browser.close())

describe('Feed video in Chrome', () => {
  it('feed-video/start: a swipe brings the next post, which starts without sound, and over a page with a video only the feed plays', async () => {
    await open(PHONE)
    await expect.poll(states).toEqual(['playing', 'idle', 'idle'])
    expect((await video()).muted).toBe(true)
    const touch = await page.context().newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 150, y }] })
    await send('touchStart', 600)
    for (let y = 560; y >= 160; y -= 50) await send('touchMove', y)
    await send('touchEnd')
    await expect.poll(states).toEqual(['idle', 'playing', 'idle'])
    // The scroll stops at a post.
    await expect.poll(async () => (await box('picture', 2)).y).toBe(0)
    expect((await video()).paused).toBe(true)
    await open(WIDE, { count: 4, over: true })
    // The first item is the video of the page. It never starts, also between two posts.
    await post(1).locator('video').evaluate((el) => el.addEventListener('play', () => document.body.setAttribute('data-below', '')))
    await expect.poll(states).toEqual(['idle', 'playing', 'idle', 'idle', 'idle'])
    await page.getByRole('feed').focus()
    for (const now of [2, 3]) {
      await page.keyboard.press('ArrowDown')
      await expect.poll(async () => (await states()).indexOf('playing')).toBe(now)
    }
    expect([await post(5).locator('video').getAttribute('poster'), await page.evaluate(() => document.body.hasAttribute('data-below'))]).toEqual(['/poster.svg', false])
  })

  it('feed-video/layout and feed-video/target: on a phone, from edge to edge with the parts on the picture', async () => {
    await open(PHONE, {}, { 'data-density': 'touch' })
    expect(await box('picture')).toEqual({ x: 0, y: 0, width: 390, height: 760 })
    expect([await css('picture', 'border-top-left-radius'), await post(1).locator('video').evaluate((el) => getComputedStyle(el).objectFit)]).toEqual(['0px', 'cover'])
    const [rail, sound, text] = [await box('actions'), await box('sound'), await box('text')]
    expect([390 - rail.x - rail.width, 760 - rail.y - rail.height]).toEqual([6, 96])
    expect([sound.y, 390 - sound.x - sound.width, text.x, 760 - text.y - text.height]).toEqual([10, 4, 14, 20])
    // The button is also behind the number, thus the focus ring goes around the two, and a press on the number is a press.
    const save = page.getByRole('button', { name: 'Save, 12 saves' }).first()
    const [button, icon, count] = [await save.boundingBox(), await save.locator('[data-part="icon"]').boundingBox(), await box('count')]
    if (!button || !icon) throw new Error('No action')
    expect([sound.width, sound.height, rail.width, button.width, button.height, icon.y - button.y]).toEqual([44, 44, 44, 44, 54, 9])
    expect([count.y > icon.y + icon.height, count.y + count.height]).toEqual([true, button.y + button.height])
    const label = await page.evaluate(([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.closest('button')?.ariaLabel, [count.x + 3, count.y + count.height - 2])
    expect(label).toBe('Save, 12 saves')
    expect(await longWord(page, '[data-part="text"]')).toBe(0)
    // A video that is not 9:16 shows complete, and the picture still fills the screen.
    await open(PHONE, { ratio: 'wide' })
    expect([await box('picture'), await post(1).locator('video').evaluate((el) => getComputedStyle(el).objectFit)]).toEqual([{ x: 0, y: 0, width: 390, height: 760 }, 'contain'])
    // A long text ends below the top row, and it scrolls.
    await open(PHONE, { long: true }, { 'data-density': 'touch' })
    const [info, top] = [await box('information'), await box('sound')]
    expect([info.y, info.y + info.height, top.y + top.height]).toEqual([54, 760, 54])
    await expect.poll(async () => (await states())[0]).toBe('playing')
    await part('information').getByRole('group').focus()
    await page.keyboard.press('End')
    await expect.poll(async () => 760 - (await box('text')).y - (await box('text')).height).toBe(20)
    expect((await box('picture')).y).toBe(0)
    expect(await axeFindings(page)).toEqual([])
    await page.touchscreen.tap(100, 400)
    await expect.poll(async () => (await states())[0]).toBe('paused')
    // On a phone, the picture covers the edge of the feed. The ring of the feed is on the picture.
    await page.getByRole('feed').focus()
    expect([await css('ring', 'display'), await css('ring', 'outline-width'), await box('ring')]).toEqual(['block', '2px', await box('picture')])
  })

  it('feed-video/layout: in a wide window, one column at the center and the actions next to it', async () => {
    for (const [dir, theme, color] of [
      ['ltr', 'light', 'rgb(30, 30, 30)'],
      ['rtl', 'dark', 'rgb(224, 224, 224)'],
    ] as const) {
      await open(WIDE, {}, { dir, 'data-theme': theme })
      const [picture, rail] = [await box('picture'), await box('action')]
      expect([picture.height, (picture.height * 9) / 16 - picture.width]).toEqual([668, 0])
      expect(picture.x + picture.width / 2).toBeCloseTo(512, 1)
      expect(await css('picture', 'border-top-left-radius')).toBe('12px')
      const gap = dir === 'ltr' ? rail.x - picture.x - picture.width : picture.x - rail.x - rail.width
      expect(Math.round(gap)).toBe(12)
      // The actions have the color of the page.
      expect(await part('action').getByRole('button').evaluate((el) => getComputedStyle(el).color)).toBe(color)
      // A post with no actions has its picture at the same place.
      expect((await box('picture', 3)).x).toBe(picture.x)
    }
    // The picture has the ratio of its video, with room for the actions, and the actions end at its bottom edge.
    for (const [ratio, width, height] of [
      ['square', 668, 668],
      ['portrait', 534, 668],
      ['wide', 888, 500],
    ] as const) {
      await open(WIDE, { ratio })
      const [picture, rail] = [await box('picture'), await box('actions')]
      expect([picture.width, picture.x + picture.width / 2, picture.y + picture.height / 2].map(Math.round)).toEqual([width, 512, 350])
      // The height comes from the ratio. The browsers round it in different ways.
      expect(Math.abs(picture.height - height)).toBeLessThan(1)
      expect(Math.round(picture.y + picture.height - rail.y - rail.height)).toBe(20)
      // The focus ring of an action has room in the feed.
      expect(1024 - rail.x - (await box('action')).width).toBeGreaterThanOrEqual(12)
    }
  })

  it('feed-video/scrim: the shade has its full strength behind each text and each control', async () => {
    await open(PHONE, {}, { 'data-density': 'touch' })
    const [top, sound, heading, info, text] = [await box('top'), await box('sound'), await box('heading'), await box('information'), await box('text')]
    // The top: full strength from the edge to 72 px above its end. The icon has 11 px of space in its button.
    const full = top.y + top.height - 72
    expect(sound.y + sound.height - 11).toBeLessThanOrEqual(full)
    expect(heading.y + heading.height / 2 + 11).toBeLessThanOrEqual(full)
    expect(text.y).toBeGreaterThanOrEqual(info.y + 64)
    // The cloud behind the actions is 16 px larger than the actions, which is two times its blur.
    const cloud = await part('actions').evaluate((el) => {
      const { top: y, filter, backgroundColor } = getComputedStyle(el, '::before')
      return [y, filter, backgroundColor]
    })
    expect(cloud).toEqual(['-16px', 'blur(8px)', 'rgba(0, 0, 0, 0.55)'])
  })

  it('feed-video/quiet: with reduced motion, the poster stays until the press', async () => {
    await open({ ...PHONE, reducedMotion: true }, { duration: 45 })
    await page.waitForTimeout(400)
    // The browser does not load the video before the press.
    expect([await states(), requests, await part('length').innerText()]).toEqual([['poster', 'poster', 'poster'], 0, '0:45'])
    const [icon, length] = [await box('play-icon'), await box('length')]
    expect([icon.width, length.height, length.y - icon.y - icon.height]).toEqual([64, 22, 12])
    await page.touchscreen.tap(195, 380)
    await expect.poll(async () => (await video()).time).toBeGreaterThan(0.1)
    expect([await states(), requests]).toEqual([['playing', 'poster', 'poster'], 1])
    // A phone in landscape: the information comes up to the place of the length, and the length does not show.
    await open({ viewport: { width: 667, height: 375 }, touch: true, reducedMotion: true }, { duration: 45, children: 'New bags are available. '.repeat(36) })
    const over = async () => {
      const [text, label] = [await part('information').locator('> *').boundingBox(), await box('length')]
      return [(text?.y ?? 0) < label.y + label.height, await css('length', 'visibility')]
    }
    await expect.poll(over).toEqual([true, 'hidden'])
    // Only the information changes, and the window keeps its size.
    const say = (times: number) =>
      part('information').evaluate((el, n) => {
        const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode() as Text
        text.data = 'New bags are available. '.repeat(n)
      }, times)
    await say(1)
    await expect.poll(over).toEqual([false, 'visible'])
    await say(36)
    await expect.poll(over).toEqual([true, 'hidden'])
    await page.setViewportSize({ width: 667, height: 760 })
    await expect.poll(over).toEqual([false, 'visible'])
  })

  it('feed-video/press: a tap pauses, a second tap plays, and a tap on a control in the heading goes to the control', async () => {
    await open(PHONE)
    await expect.poll(async () => (await states())[0]).toBe('playing')
    // The text is on the picture: a tap on it goes to the picture.
    const text = await box('text')
    await page.touchscreen.tap(text.x + 5, text.y + 5)
    await expect.poll(async () => (await states())[0]).toBe('paused')
    expect(await part('play-icon').isVisible()).toBe(true)
    await page.touchscreen.tap(195, 380)
    await expect.poll(async () => (await states())[0]).toBe('playing')
    await open(PHONE, { control: true })
    await expect.poll(async () => (await states())[0]).toBe('playing')
    const following = post(1).getByRole('radio', { name: 'Following' })
    await following.tap()
    expect([await following.getAttribute('aria-checked'), (await states())[0]]).toEqual(['true', 'playing'])
    // Each type of control in the information takes its press.
    const taken = await part('information').evaluate((el) =>
      [...el.querySelectorAll('select, textarea, summary')].map((field) => {
        const b = field.getBoundingClientRect()
        return field === document.elementFromPoint(b.x + 5, b.y + b.height / 2)
      }),
    )
    expect(taken).toEqual([true, true, true])
    await post(1).getByText('More').tap()
    expect([await part('information').locator('details').getAttribute('open'), (await states())[0]]).toEqual(['', 'playing'])
  })

  it('feed-video/feed: the down key goes to the next post with the focus, and only the posts near it load', async () => {
    await open(WIDE, { count: 5 })
    await expect.poll(states).toEqual(['playing', 'idle', 'idle', 'idle', 'idle'])
    await expect.poll(() => [...asked].sort()).toEqual(['?0', '?1'])
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('feed')
    await page.keyboard.press('Tab')
    expect([await css('surface', 'outline-width'), await css('surface', 'outline-offset'), await css('surface', 'outline-color')]).toEqual(['2px', '-4px', 'rgb(255, 255, 255)'])
    await page.keyboard.press('ArrowDown')
    await expect.poll(states).toEqual(['idle', 'playing', 'idle', 'idle', 'idle'])
    expect(await part('surface', 2).evaluate((el) => el === document.activeElement)).toBe(true)
    await page.keyboard.press(' ')
    await expect.poll(states).toEqual(['idle', 'paused', 'idle', 'idle', 'idle'])
    await expect.poll(() => [...asked].sort()).toEqual(['?0', '?1', '?2'])
    // Two keys, one after the other.
    await page.waitForTimeout(700)
    await page.keyboard.press('ArrowUp')
    await expect.poll(states).toEqual(['playing', 'idle', 'idle', 'idle', 'idle'])
    await page.waitForTimeout(700)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect.poll(states).toEqual(['idle', 'idle', 'playing', 'idle', 'idle'])
  })

  it('feed-video/sound: the next post starts with the sound after the user turned it on', async () => {
    await open(WIDE)
    await expect.poll(async () => (await states())[0]).toBe('playing')
    await part('sound').click()
    expect((await video()).muted).toBe(false)
    await page.keyboard.press('ArrowDown')
    await expect.poll(states).toEqual(['idle', 'playing', 'idle'])
    expect([(await video(2)).muted, await part('sound', 2).getAttribute('aria-label')]).toEqual([false, 'Turn off sound'])
  })

  it('feed-video/progress: a line of 2 px at the bottom edge, which starts at the left in right-to-left', async () => {
    await open(PHONE, {}, { dir: 'rtl' })
    const line = await box('progress')
    expect([line.y + line.height, line.height, line.width]).toEqual([760, 2, 390])
    await expect.poll(async () => (await video()).time, { timeout: 4000 }).toBeGreaterThan(1)
    await part('surface').click({ position: { x: 100, y: 300 } })
    const played = await part('progress').locator('span').boundingBox()
    expect(played?.x).toBe(0)
    expect((played?.width ?? 0) / 390).toBeCloseTo((await video()).time / 6, 1)
  })

  it('feed-video/failed: the post keeps its size, and the next one plays', async () => {
    await open(PHONE, { bad: 0 })
    await expect.poll(states).toEqual(['failed', 'idle', 'idle'])
    expect([(await box('picture')).height, await part('failure').innerText()]).toEqual([760, 'Cannot play this video\nTry again'])
    expect(await longWord(page, '[data-part="failure"]')).toBe(0)
    await page.locator('[role="feed"]').evaluate((el) => el.scrollTo({ top: 760, behavior: 'instant' }))
    await expect.poll(states).toEqual(['failed', 'playing', 'idle'])
    // In a low picture, a long information scrolls below the problem.
    for (const ratio of ['wide', 'square']) {
      await open(PHONE, { bad: 0, alone: true, count: 1, long: true, ratio }, { 'data-density': 'touch' })
      await expect.poll(states).toEqual(['failed'])
      const [picture, sound, failure, info] = [await box('picture'), await box('sound'), await box('failure'), await box('information')]
      expect([sound.y + sound.height <= failure.y, failure.y + failure.height <= info.y, info.height > 40, info.y + info.height]).toEqual([true, true, true, picture.y + picture.height])
      const again = part('failure').getByRole('button')
      expect(await again.evaluate((el) => {
        const b = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
      })).toBe(true)
      expect(await part('information').locator('> *').evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
    }
    // With a text size of 200 % in a small window, the user scrolls to Try again.
    await open({ viewport: { width: 320, height: 568 }, touch: true }, { bad: 0, alone: true, count: 1, ratio: 'wide' }, { 'data-density': 'touch' })
    await expect.poll(states).toEqual(['failed'])
    await textSize(page, 200)
    const again = part('failure').getByRole('button')
    await again.scrollIntoViewIfNeeded()
    const [low, action] = [await box('picture'), await again.boundingBox()]
    expect([(action?.y ?? 0) >= low.y, (action?.y ?? 0) + (action?.height ?? 0) <= low.y + low.height]).toEqual([true, true])
  })

  it('feed-video/motion: with reduced motion, the next post is there at once and the icons only fade', async () => {
    await open({ ...WIDE, reducedMotion: true })
    await page.locator('[role="feed"]').focus()
    await page.keyboard.press('ArrowDown')
    expect((await box('picture', 2)).y).toBe(16)
    const press = () => part('action').locator('button')
    expect([await iconMotion(press()), await press().getAttribute('aria-pressed')]).toEqual([[[], ['opacity 100']], 'true'])
    // With motion, only the filled save icon grows from 0, with spring-pop. A different icon changes in 150 ms.
    await open(WIDE)
    await expect.poll(async () => (await video()).paused).toBe(false)
    const save = part('action').locator('button')
    const scale = (n: number, button = save) => button.locator('[data-part="icons"] > *').nth(n).evaluate((el) => [getComputedStyle(el).scale, getComputedStyle(el).opacity])
    expect([await scale(0), await scale(1)]).toEqual([['1', '1'], ['0', '0']])
    expect([await iconSize(save), await iconSize(part('sound'))]).toEqual([[26, 26], [22, 22]])
    // The outline stays below the filled icon.
    expect(await iconMotion(save)).toEqual([[], ['opacity 100', 'scale 411']])
    await expect.poll(() => scale(1)).toEqual(['1', '1'])
    expect(await iconMotion(save)).toEqual([[], ['opacity 100', 'scale 100']])
    const sound = part('sound')
    expect([await scale(0, sound), await scale(1, sound)]).toEqual([['0.8', '0'], ['1', '1']])
    expect(await iconMotion(sound)).toEqual([['opacity 150', 'scale 150'], ['opacity 150', 'scale 150']])
    await expect.poll(async () => [await scale(0, sound), await scale(1, sound)]).toEqual([['1', '1'], ['0.8', '0']])
    expect(await axeFindings(page)).toEqual([])
  })

  it('feed-video/layout: a post with no feed has the ratio of its video and is not higher than the window', async () => {
    const size = async () => [Math.round((await box('picture')).width), Math.round((await box('picture')).height)]
    await open(PHONE, { alone: true, count: 1 })
    expect(await size()).toEqual([390, 693])
    await open(WIDE, { alone: true, count: 1 })
    expect((await size())[1]).toBe(700)
    await open(WIDE, { alone: true, count: 1, ratio: 'square' })
    expect(await size()).toEqual([700, 700])
    // The actions can be higher than a small picture. The picture keeps its ratio.
    await open(WIDE, { alone: true, count: 1, ratio: 'wide' })
    await page.evaluate(() => Object.assign((document.getElementById('app') as HTMLElement).style, { width: '260px' }))
    await expect.poll(async () => (await box('picture')).width).toBeLessThan(260)
    const [low, rail] = [await box('picture'), await box('actions')]
    // The actions have a space of 20 px below them.
    expect([Math.round((low.width / low.height) * 100), rail.height + 20 > low.height]).toEqual([178, true])
    // On a phone, a low picture has no room for the actions: they are next to it, and the sound stays free.
    const free = (name: string) => part(name).evaluate((el) => {
      const b = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
    })
    for (const ratio of ['wide', 'square']) {
      await open({ viewport: { width: 320, height: 568 }, touch: true }, { alone: true, count: 1, ratio })
      await part('sound').waitFor()
      const [picture, actions] = [await box('picture'), await box('actions')]
      expect([Math.round((picture.width / picture.height) * 100), actions.x - picture.x - picture.width, actions.y >= 0, 320 - actions.x - actions.width, await free('sound')]).toEqual([ratio === 'wide' ? 178 : 100, 12, true, 4, true])
    }
    // In a low window, the picture is not as wide as the post, and the actions stay on it.
    await open({ viewport: { width: 667, height: 375 }, touch: true }, { alone: true, count: 1 })
    const [picture, actions] = [await box('picture'), await box('actions')]
    expect([Math.round(picture.width), actions.x > picture.x, actions.x + actions.width <= picture.x + picture.width]).toEqual([211, true, true])
    // The scrim of the actions ends at the edge of the picture.
    const scrimAt = (x: number) => page.evaluate(([a, b]) => document.elementFromPoint(a ?? 0, b ?? 0)?.closest('[data-part=actions]') !== null, [x, actions.y + actions.height / 2])
    expect([await scrimAt(picture.x + picture.width - 1), await scrimAt(picture.x + picture.width + 3)]).toEqual([true, false])
  })
})
