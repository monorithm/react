// @vitest-environment node
// The browser test of the File upload: the real drag, the real CSS, and the real focus in the Chrome of the computer. Each
// test name starts with the id of a clause of ir/contracts/file-upload.json.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { lowTexts, pixelContrast } from './contrast'
import { misfits } from './fits'
import { axeFindings, giveImage, live, type Live, type LiveOptions, ROOT, SHOW, textSize } from './media.live'

const ENTRY = `import { createElement as h } from 'react'
import { MomentProvider } from '${ROOT}/src/contexts/moment-context'
import { BottomSheet } from '${ROOT}/src/components/bottom-sheet'
import { FileUpload } from '${ROOT}/src/components/file-upload'
${SHOW}
const items = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: id + '.jpg', kind: 'image', state: 'ready', preview: '/' + id + '.svg' }))
// A failed file with long texts, as in some languages, and names with no space.
const long = {
  defaultValue: [{ id: 'f', name: 'x'.repeat(60) + '-2026.pdf', kind: 'file', state: 'failed', file: new File(['x'], 'f.pdf') }, items[0]],
  help: 'y'.repeat(60),
  messages: { failed: 'Hochladen fehlgeschlagen', retry: 'Erneut versuchen', cover: 'Titelbild' },
}
// The same file as a photo: the first photo has the label Cover.
const photo = { ...long, defaultValue: [{ ...long.defaultValue[0], name: 'IMG_2026.jpg', kind: 'image' }] }
window.moments = []
window.sequence = 'abcde'
window.runs = []
const upload = (props, count) => h(FileUpload, {
  label: 'Photos', defaultValue: items.slice(0, count), locale: 'en',
  onUpload: (file, controls) => new Promise((resolve) => window.runs.push({ name: file.name, resolve, ...controls })),
  onValueChange: (list) => { window.sequence = list.map((i) => i.id).join('') },
  ...props,
})
window.mount = (props = {}, count = 5) => show(
  h(MomentProvider, { onMoment: (m) => window.moments.push(m.moment) },
    props === 'sheet' ? h(BottomSheet, { title: 'Photos', defaultOpen: true }, upload({}, count)) : upload({ long, photo }[props] ?? props, count)))`

const files = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id, i) => [`/${id}.svg`, giveImage(['#a33', '#3a3', '#33a', '#aa3', '#3aa'][i] ?? '#aaa')]))
let env: Live
let page: Page

/** Opens the page with five files in 420 px: three tiles in the first row. */
const open = async (options: LiveOptions = {}, attrs: Record<string, string> = {}, count = 5, props: object | 'long' | 'photo' | 'sheet' = {}) => {
  page = await env.open(options, files)
  await page.evaluate(
    ([a, n, p]) => {
      const root = document.documentElement
      for (const [key, value] of Object.entries(a as Record<string, string>)) root.setAttribute(key, value)
      ;(document.getElementById('app') as HTMLElement).style.cssText = 'box-sizing:border-box;width:424px;padding:20px;height:2000px'
      ;(window as unknown as { mount: (props: unknown, count: number) => void }).mount(p, n as number)
    },
    [attrs, count, props] as const,
  )
  await page.locator('[data-mono]').first().waitFor()
  // The files start at 20 px, for each height of the label above them.
  await page.evaluate(() => {
    const top = document.querySelector('[data-part="files"]')?.getBoundingClientRect().top ?? 0
    ;(document.getElementById('app') as HTMLElement).style.marginTop = `${20 - top}px`
  })
}
const tile = (id: string) => page.locator(`[data-tile="${id}"]`)
/** The place of a tile with no scale: a drag lifts the tile from its center. The scale can change at the same time. */
const at = (id: string) =>
  tile(id).evaluate((el) => {
    const box = el.getBoundingClientRect()
    const { offsetWidth, offsetHeight } = el as HTMLElement
    return { x: Math.round(box.x + (box.width - offsetWidth) / 2), y: Math.round(box.y + (box.height - offsetHeight) / 2) }
  })
const order = () => page.locator('[data-tile]').evaluateAll((els) => els.map((el) => el.getAttribute('data-tile')).join(''))
const read = <T,>(name: string) => page.evaluate((n) => (window as unknown as Record<string, unknown>)[n], name) as Promise<T>
const settle = () => page.waitForFunction(() => !document.querySelector('[data-release], [data-held]') && document.getAnimations().length === 0)

beforeAll(async () => {
  env = await live(ENTRY)
}, 120_000)
afterAll(() => env?.browser.close())
beforeEach(() => {
  page = undefined as unknown as Page
})

describe('FileUpload in Chrome', () => {
  it('file-upload/drag: the file follows the pointer 1 : 1 after 8 px, and the other files make space', async () => {
    await open()
    expect([await at('a'), await at('b'), await at('d')]).toEqual([{ x: 20, y: 20 }, { x: 152, y: 20 }, { x: 20, y: 152 }])
    await page.mouse.move(60, 80)
    await page.mouse.down()
    await page.mouse.move(66, 80)
    expect(await page.locator('[data-held]').count()).toBe(0)
    // The drag starts at this point: the tile does not jump.
    await page.mouse.move(70, 80)
    expect(await at('a')).toEqual({ x: 20, y: 20 })
    await page.mouse.move(70 + 264, 90)
    expect(await at('a')).toEqual({ x: 284, y: 30 })
    await expect.poll(async () => [await at('b'), await at('c')]).toEqual([{ x: 20, y: 20 }, { x: 152, y: 20 }])
    // The document keeps its sequence until the release.
    expect([await order(), await read('sequence')]).toEqual(['abcde', 'abcde'])
    await page.mouse.up()
    await settle()
    expect([await order(), await read('sequence')]).toEqual(['bcade', 'bcade'])
    expect([await at('b'), await at('a'), await at('d')]).toEqual([{ x: 20, y: 20 }, { x: 284, y: 20 }, { x: 20, y: 152 }])
    expect(await read('moments')).toEqual(['drag-start', 'select', 'snap'])
    // The click at the end of the drag did not select the file.
    expect(await page.locator('[aria-pressed="true"]').count()).toBe(0)
  })

  it('file-upload/drag: a file goes to a different row, and Escape puts it back', async () => {
    await open()
    await page.mouse.move(60, 200)
    await page.mouse.down()
    await page.mouse.move(70, 200)
    await page.mouse.move(202, 70, { steps: 4 })
    await expect.poll(async () => [await at('b'), await at('c')]).toEqual([{ x: 284, y: 20 }, { x: 20, y: 152 }])
    await page.keyboard.press('Escape')
    await settle()
    await page.mouse.up()
    expect([await order(), await at('b'), await at('d')]).toEqual(['abcde', { x: 152, y: 20 }, { x: 20, y: 152 }])
    // The upload is in a box that scrolls: the file stays at the pointer.
    const box = page.locator('#app')
    await box.evaluate((el) => Object.assign((el as HTMLElement).style, { height: '200px', overflow: 'auto' }))
    await page.mouse.move(60, 80)
    await page.mouse.down()
    await page.mouse.move(70, 80)
    await page.mouse.move(70, 100)
    await page.mouse.wheel(0, 40)
    await expect.poll(() => box.evaluate((el) => el.scrollTop)).toBe(40)
    await expect.poll(() => at('a')).toEqual({ x: 20, y: 40 })
    expect(await at('b')).toEqual({ x: 152, y: -20 })
    await page.keyboard.press('Escape')
    await page.mouse.up()
  })

  it('file-upload/drag: on a touch screen, a hold starts the drag, and a movement before it scrolls the page', async () => {
    await open({ touch: true, viewport: { width: 424, height: 700 } }, { 'data-density': 'touch' })
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await touch('touchStart', 60, 200)
    for (const y of [180, 160, 140, 120]) await touch('touchMove', 60, y)
    await touch('touchEnd')
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(40)
    expect(await order()).toBe('abcde')
    // The page must be at rest: a browser does not let a script stop a scroll that is in progress.
    let last = -1
    await expect.poll(async () => last === (last = await page.evaluate(() => scrollY)), { interval: 200, timeout: 8000 }).toBe(true)
    await page.evaluate(() => scrollTo(0, 0))
    await touch('touchStart', 60, 80)
    await page.locator('[data-held]').waitFor()
    for (const x of [90, 130, 170, 200]) await touch('touchMove', x, 80)
    await touch('touchEnd')
    await settle()
    expect([await order(), await page.evaluate(() => scrollY)]).toEqual(['bacde', 0])

    // A sheet does not follow the finger that drags a file, and a second finger does not stop the drag.
    await open({ touch: true, viewport: { width: 424, height: 700 } }, { 'data-density': 'touch' }, 5, 'sheet')
    await settle()
    const top = async () => (await page.getByRole('dialog').boundingBox())?.y
    const [sheet, from] = [await top(), await at('a')]
    const [x, y] = [from.x + 60, from.y + 60]
    const second = await page.context().newCDPSession(page)
    const touches = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [number, number][]) =>
      second.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) })
    await touches('touchStart', [x, y])
    await page.locator('[data-held]').waitFor()
    for (const move of [30, 60, 90, 120]) await touches('touchMove', [x, y + move])
    await touches('touchStart', [x, y + 120], [x + 132, y])
    expect([await top(), (await at('a')).y - from.y]).toEqual([sheet, 120])
    await touches('touchEnd')
    await settle()
    expect([await top(), await read('sequence')]).toEqual([sheet, 'bcdae'])
    // The same with a mouse, also after Escape puts the file back.
    await open({ viewport: { width: 424, height: 700 } }, {}, 5, 'sheet')
    await settle()
    const [place, file] = [await top(), await at('a')]
    await page.mouse.move(file.x + 40, file.y + 40)
    await page.mouse.down()
    for (const down of [20, 90, 150]) {
      await page.mouse.move(file.x + 40, file.y + 40 + down)
      expect(await top()).toBe(place)
    }
    await page.keyboard.press('Escape')
    await page.mouse.move(file.x + 40, file.y + 191)
    await page.mouse.up()
    await settle()
    expect([await top(), await read('sequence')]).toEqual([place, 'abcde'])
  })

  it('file-upload/tap: two taps give a new sequence', async () => {
    await open({ touch: true })
    await tile('a').tap({ position: { x: 40, y: 80 } })
    expect(await page.locator('[aria-pressed="true"]').getAttribute('aria-label')).toBe('a.jpg, 1 of 5')
    await tile('e').tap({ position: { x: 40, y: 80 } })
    await settle()
    expect(await order()).toBe('bcdea')
  })

  it('file-upload/tap: the file keeps the focus and its ring when it moves', async () => {
    await open()
    await page.keyboard.press('Tab')
    const focus = () => page.evaluate(() => [document.activeElement?.getAttribute('aria-label'), getComputedStyle(document.activeElement as Element).outlineWidth])
    expect(await focus()).toEqual(['a.jpg, 1 of 5', '2px'])
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    expect(await focus()).toEqual(['a.jpg, 2 of 5', '2px'])
    // The arrow down key goes to the next row: three files in a row.
    await page.keyboard.press('ArrowDown')
    expect(await focus()).toEqual(['a.jpg, 5 of 5', '2px'])
    await page.keyboard.press('Space')
    await settle()
    expect([await order(), await read('sequence')]).toEqual(['bcdea', 'bcdea'])
  })

  it('file-upload/motion: spring-quick for the other files, spring-sheet at the release', async () => {
    await open()
    const time = (id: string) => tile(id).evaluate((el) => getComputedStyle(el).transitionDuration)
    const lift = (id: string) => tile(id).evaluate((el) => [getComputedStyle(el).scale, getComputedStyle(el).boxShadow === 'none'])
    expect([await time('b'), await tile('b').evaluate((el) => getComputedStyle(el).transitionProperty)]).toEqual(['0.186s, 0.15s, 0.15s', 'translate, scale, box-shadow'])
    await page.mouse.move(60, 80)
    await page.mouse.down()
    await page.mouse.move(70, 80)
    // The drag lifts the file in 150 ms. The scale moves, and the position follows the pointer with no motion.
    expect(await tile('a').evaluate((el) => el.getAnimations().map((a) => [(a as CSSTransition).transitionProperty, a.effect?.getTiming().duration]))).toEqual([['box-shadow', 150], ['scale', 150]])
    await page.mouse.move(202, 80)
    await expect.poll(() => lift('a')).toEqual(['1.03', false])
    expect(await lift('b')).toEqual(['none', true])
    await page.mouse.up()
    expect([await time('a'), await tile('a').getAttribute('data-release')]).toEqual(['0.372s, 0.15s, 0.15s', ''])
    await settle()
    expect(await lift('a')).toEqual(['none', true])
  })

  it('file-upload/motion: with reduced motion, the file follows the pointer, and each file goes to its position immediately', async () => {
    await open({ reducedMotion: true })
    await page.mouse.move(60, 80)
    await page.mouse.down()
    await page.mouse.move(70, 80)
    await page.mouse.move(202, 100)
    expect([await at('a'), await at('b')]).toEqual([{ x: 152, y: 40 }, { x: 20, y: 20 }])
    expect(await tile('a').evaluate((el) => getComputedStyle(el).scale)).toBe('1')
    await page.mouse.up()
    // The app gets the new sequence at the release, thus a form that the user sends has it.
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve)))
    expect(await read('sequence')).toBe('bacde')
    expect([await at('a'), await page.evaluate(() => document.getAnimations().length)]).toEqual([{ x: 152, y: 20 }, 0])
  })

  it('file-upload/direction: in right-to-left, the sequence starts at the right', async () => {
    await open({}, { dir: 'rtl' })
    const [a, b] = [await at('a'), await at('b')]
    expect(a.x - b.x).toBe(132)
    const remove = await tile('a').locator('[data-part="remove"]').boundingBox()
    expect((remove?.x ?? 0) - a.x).toBe(6)
    await page.mouse.move(a.x + 60, 80)
    await page.mouse.down()
    await page.mouse.move(a.x + 50, 80)
    await page.mouse.move(a.x + 50 - 132, 80)
    await page.mouse.up()
    await settle()
    expect(await order()).toBe('bacde')
  })

  it('file-upload/target: the remove button has a target of 24 px for pointer and 44 px for touch', async () => {
    for (const [density, size] of [['pointer', 24], ['touch', 44]] as const) {
      await open({}, { 'data-density': density })
      const target = await tile('a')
        .locator('[data-part="remove"]')
        .evaluate((el) => {
          const { x, y, width, height } = el.getBoundingClientRect()
          const [cx, cy] = [x + width / 2, y + height / 2]
          const hit = (dx: number, dy: number) => el.contains(document.elementFromPoint(cx + dx, cy + dy))
          let half = 0
          while (hit(-half - 1, 0) && hit(0, half + 1) && half < 60) half += 1
          return { width, target: half * 2 }
        })
      expect(target.width).toBe(24)
      expect(Math.abs(target.target - size)).toBeLessThanOrEqual(2)
    }
  })

  it('file-upload/add: a drag shows the accent colors, a real file starts its upload, and each density has its texts', async () => {
    const text = () => page.locator('[data-part="area"]').evaluate((el) => (el as HTMLElement).innerText.split('\n').filter(Boolean))
    await open({}, { 'data-density': 'touch' }, 0)
    expect(await text()).toEqual(['Add photos and videos', 'Images up to 15 MB. Videos up to 60 seconds and 100 MB.', 'Select files'])
    await open({}, {}, 0)
    expect(await text()).toEqual(['Drag photos and videos here', 'Images up to 15 MB. Videos up to 60 seconds and 100 MB.', 'Select files', 'You can also paste an image.'])
    const area = page.locator('[data-part="area"]')
    const fill = () => area.evaluate((el) => getComputedStyle(el).backgroundColor)
    const rest = await fill()
    await page.evaluate(() => {
      const data = new DataTransfer()
      data.items.add(new File(['x'], 'a.png', { type: 'image/png' }))
      document.querySelector('[data-part="area"]')?.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: data }))
    })
    await expect.poll(fill).not.toBe(rest)
    await page.locator('input[type="file"]').setInputFiles({ name: 'front.png', mimeType: 'image/png', buffer: Buffer.from('x') })
    await page.evaluate(() => (window as unknown as { runs: { onProgress: (n: number) => void }[] }).runs[0]?.onProgress(0.64))
    await expect.poll(() => page.locator('[data-part="amount"]').textContent()).toBe('64%')
    const [bar, value] = [await page.locator('[data-part="bar"]').boundingBox(), page.locator('[data-part="bar"] > *')]
    expect([bar?.width, bar?.height]).toEqual([100, 4])
    await expect.poll(async () => Math.round((await value.boundingBox())?.width ?? 0)).toBe(64)
  })

  it('file-upload/add: the texts of the area have a contrast of 4.5 to 1 or more, also while a file is above it', async () => {
    for (const theme of ['light', 'dark']) {
      await open({}, { 'data-theme': theme }, 0)
      // The accent fill of the area lets the page show through.
      await page.addStyleTag({ content: '[data-theme]{background:var(--mono-color-role-bg)}' })
      const area = page.locator('[data-part="area"]')
      // The title, the hint, the label of the button, and the line about an image that the user pastes.
      expect(await lowTexts(area), theme).toEqual({ texts: 4, low: [] })
      await page.evaluate(() => {
        const data = new DataTransfer()
        data.items.add(new File(['x'], 'a.png', { type: 'image/png' }))
        document.querySelector('[data-part="area"]')?.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: data }))
      })
      await page.waitForSelector('[data-over]')
      expect(await lowTexts(area), `${theme}: a file is above the area`).toEqual({ texts: 4, low: [] })
    }
  })

  it('file-upload/progress: during the upload, the type, the name, and the percentage of a file with no picture have a contrast of 4.5 to 1 or more', async () => {
    const files = [
      { id: 'p', name: 'contract.pdf', kind: 'file' },
      { id: 'h', name: 'photo.heic', kind: 'image' },
      { id: 'v', name: 'tour.mov', kind: 'video' },
    ].map((file) => ({ ...file, state: 'uploading', progress: 0.4 }))
    for (const theme of ['light', 'dark']) {
      await open({}, { 'data-theme': theme }, 0, { defaultValue: files })
      const measured: Record<string, boolean> = {}
      for (const { id } of files) {
        const texts = { name: tile(id).locator('[data-part="name"]'), amount: tile(id).getByText('40%') }
        for (const [part, text] of Object.entries(texts)) measured[`${id} ${part}`] = (await pixelContrast(page, text)) >= 4.5
      }
      measured['p type'] = (await pixelContrast(page, tile('p').getByText('PDF', { exact: true }))) >= 4.5
      expect(measured, theme).toEqual({ 'p name': true, 'p amount': true, 'p type': true, 'h name': true, 'h amount': true, 'v name': true, 'v amount': true })
    }
  })

  it('file-upload/progress: with a larger text, the name of a file with no picture is not below its percentage, and the tile is higher', async () => {
    // The first photo also has the label Cover. In a narrow window, a long type, or a name with no type, can go below the remove button.
    const files = [
      { id: 'h', name: 'IMG-2026-holiday-picture.heic', kind: 'image' },
      { id: 'p', name: 'insurance-certificate-2026.pdf', kind: 'file' },
      { id: 'r', name: 'README', kind: 'file' },
      { id: 'l', name: 'LICENSE', kind: 'file' },
      { id: 'm', name: 'notes.markdown', kind: 'file' },
    ].map((file) => ({ ...file, state: 'uploading', progress: 0.35 }))
    await open({ viewport: { width: 390, height: 900 } }, { 'data-density': 'touch' }, 0, { defaultValue: files })
    for (const [size, width] of [[100, 390], [150, 390], [200, 390], [175, 320], [250, 320]] as const) {
      await page.evaluate((next) => ((document.getElementById('app') as HTMLElement).style.width = `${next}px`), width)
      await textSize(page, size)
      // With the usual text size, a long name is cut in the middle.
      if (size > 100) expect(await misfits(page, '[data-mono="file-upload"]'), `${size} %`).toEqual([])
      for (const { id } of files) {
        const found = await tile(id).evaluate((el) => {
          const box = (part: string) => [...el.querySelectorAll(part)].map((own) => own.getBoundingClientRect())
          const lines = (part: string) => {
            const range = document.createRange()
            range.selectNodeContents(el.querySelector(part) as Element)
            return [...range.getClientRects()].filter((line) => line.width > 1)
          }
          const marks = [...lines('[data-part="amount"] > span'), ...box('[data-part="bar"], [data-part="cover"], [data-part="remove"]')]
          const over = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1
          const content = box('[data-part="page"] > *') as [DOMRect, DOMRect]
          const { top, bottom, width, height } = el.getBoundingClientRect()
          return {
            marks: marks.length,
            covered: [...lines('[data-part="page"] > :first-child'), ...lines('[data-part="name"]')].filter((part) => marks.some((mark) => over(part, mark))).length,
            center: Math.abs(content[0].top - top - (bottom - content[1].bottom)) < 1,
            square: Math.abs(width - height) < 1,
          }
        })
        expect([found.marks, found.covered], `${id} at ${size} %`).toEqual([id === 'h' ? 4 : 3, 0])
        // With the usual text size, the content is at the center of a square. With a larger text, a long name makes the tile higher.
        if (size === 100) expect([found.center, found.square], id).toEqual([true, true])
        else if ('hp'.includes(id)) expect(found.square, `${id} at ${size} %`).toBe(false)
      }
    }
  })

  it('file-upload/failed: a failed file with long texts keeps its name and its action, and a long word breaks', async () => {
    for (const density of ['pointer', 'touch']) {
      await open({ viewport: { width: 320, height: 700 } }, { 'data-density': density }, 0, 'long')
      await page.evaluate(() => ((document.getElementById('app') as HTMLElement).style.width = '320px'))
      const failed = await tile('f').evaluate((el) => {
        const [box, message, name, remove] = [el, ...['message', 'name', 'remove'].map((part) => el.querySelector(`[data-part="${part}"]`) as HTMLElement)].map((e) => (e as HTMLElement).getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect, DOMRect]
        const line = document.createRange()
        line.selectNodeContents([...(el.querySelector('[data-part="message"]')?.childNodes ?? [])].find((node) => node.nodeType === 3) as Node)
        // The text of the action. Its button has the padding of each button.
        const action = document.createRange()
        action.selectNodeContents(el.querySelector('[data-part="message"] button') as Node)
        const retry = action.getBoundingClientRect()
        const text = el.querySelector('[data-part="name"]') as HTMLElement
        return {
          // The first line is below the middle of the remove button, and the text is above the name.
          lines: line.getBoundingClientRect().top > remove.top + remove.height / 2 && line.getBoundingClientRect().bottom <= name.top,
          name: text.scrollHeight <= text.clientHeight && name.left >= box.left && name.right <= box.right,
          retry: retry.top >= name.bottom && retry.bottom <= box.bottom && retry.left >= box.left && retry.right <= box.right,
          message: message.height,
        }
      })
      // The touch density has a larger action, and the tile is higher for the text of three lines.
      expect(failed).toEqual({ lines: true, name: true, retry: true, message: density === 'touch' ? 128 : 120 })
      expect(await page.locator('[data-mono="file-upload"]').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      // With a text size of 200 %, the tile is larger, and no text is cut.
      await textSize(page, 200)
      expect([(await tile('f').boundingBox())?.width, await misfits(page, '[data-mono="file-upload"]')]).toEqual([134, []])
      // No text of a photo is below its label or below the remove button.
      await open({ viewport: { width: 320, height: 700 } }, { 'data-density': density }, 0, 'photo')
      const covered = await tile('f').evaluate((el) => {
        const marks = ['cover', 'remove'].map((part) => (el.querySelector(`[data-part="${part}"]`) as HTMLElement).getBoundingClientRect())
        const content = document.createRange()
        content.selectNodeContents(el.querySelector('[data-part="message"]') as Node)
        const over = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
        return [marks.length, [...content.getClientRects()].filter((line) => line.width > 0 && marks.some((mark) => over(line, mark))).length]
      })
      expect(covered).toEqual([2, 0])
    }
  })

  it('file-upload/refuse: the tile and the line have the colors of the theme', async () => {
    const colors = async (theme: string) => {
      await open({}, { 'data-theme': theme })
      await page.locator('input[type="file"]').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
      await page.locator('[data-state="refused"]').waitFor()
      expect(await axeFindings(page)).toEqual([])
      return [
        await page.locator('[data-state="refused"]').evaluate((el) => getComputedStyle(el).backgroundColor),
        await page.locator('[data-part="problems"]').evaluate((el) => getComputedStyle(el).color),
      ]
    }
    const [dark, light] = [await colors('dark'), await colors('light')]
    expect(dark).not.toEqual(light)
    expect(new Set([...dark, ...light]).size).toBe(4)
  })
})
