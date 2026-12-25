// @vitest-environment node
// The browser test of the Composer: the real CSS and the real React in a real Chrome. It measures the clauses that jsdom cannot
// compute. Each test name starts with the id of a clause of the contract composer.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { contrast } from './contrast'
import { box, style } from './harness'
import { forceColors } from './navigation'

let client: Client

const at = (left: number, top: number, attrs = 'data-density="pointer"', width = 360) =>
  `${attrs} style="position:absolute;left:${left}px;top:${top}px;width:${width}px"`

beforeAll(async () => {
  client = await openClient(
    {
      pointer: at(20, 20),
      touch: at(20, 80, 'data-density="touch"'),
      light: at(20, 150, 'data-density="pointer" data-theme="light"'),
      two: at(20, 210),
      hint: at(20, 290, 'data-density="touch"', 200),
      error: at(20, 400),
      off: at(20, 480),
      wait: at(20, 560),
      rtl: at(440, 20, 'data-density="touch" dir="rtl"'),
      reduced: at(440, 100, 'data-density="pointer" data-motion="reduced"'),
      // The footer of a sheet: the bottom edge of the composer does not move.
      footer: 'data-density="touch" style="position:absolute;left:440px;top:160px;width:360px;height:400px;display:flex;align-items:flex-end"',
      // A phone of 320 px.
      small: at(860, 20, 'data-density="touch"', 288),
    },
    `
import { useState } from 'react'
import { Composer } from '@monorithm/react/components/composer'
window.sent = []
const one = (props) => <Composer label="Add a comment" onSend={(text) => void window.sent.push(text)} {...props} />
window.fail = {}
function Failing({ id, ...props }) {
  const [error, setError] = useState()
  window.fail[id] = setError
  return one({ className: 'w-full', error, ...props })
}
const cells = {
  pointer: one(), touch: one(), light: one(), reduced: <Failing id="reduced" />, footer: <Failing id="footer" />, rtl: one(), two: one({ maxLines: 2 }),
  hint: one({ placeholder: 'Write to the shop, in the language of your choice', maxLines: 1 }),
  small: <Failing id="small" limit={2000} />,
  error: one({ defaultValue: 'See the link', error: 'A comment cannot have a link. Remove the link.' }),
  off: one({ disabled: true, disabledReason: 'Sign in to write a comment.' }),
  wait: one({ defaultValue: 'It is blue.', onSend: () => new Promise((done) => { window.done = done }) }),
}
`,
    // A phone shows the page at its own width.
    '<meta name="viewport" content="width=device-width">',
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const input = (id: string) => `#${id} textarea`
const field = (id: string) => `#${id} [data-part="field"]`
const button = (id: string) => `#${id} button`
const css = (page: Page, selector: string, ...props: string[]) => Promise.all(props.map((p) => style(page, selector, p)))
const height = async (page: Page, selector: string) => (await box(page, selector)).height
const bottom = async (page: Page, selector: string) => {
  const b = await box(page, selector)
  return b.y + b.height
}
/** The height of the text that is out of view in the input. */
const hidden = (page: Page, id: string) => page.locator(input(id)).evaluate((el) => el.scrollHeight - el.clientHeight)
const sent = (page: Page) => page.evaluate(() => (window as unknown as { sent: string[] }).sent)
/** The app gives an error. */
const fail = (page: Page, id: string, error: string) =>
  page.evaluate(([i, text]) => (window as unknown as { fail: Record<string, (text: string) => void> }).fail[i as string]?.(text as string), [id, error])

describe('Composer in Chrome', () => {
  it('composer/density: 32 px for pointer and 44 px for touch, a gap of 8 px, round ends, and the text of the density', async () => {
    const page = await client.open()
    for (const [id, size, padding, text] of [['pointer', 32, '12px', '14px'], ['touch', 44, '16.5px', '16px']] as const) {
      const [f, b] = [await box(page, field(id)), await box(page, button(id))]
      expect([f.height, b.height, b.width]).toEqual([size, size, size])
      expect([b.x - (f.x + f.width), b.y - f.y, b.x + b.width - f.x]).toEqual([8, 0, 360])
      expect(await css(page, field(id), 'border-top-left-radius', 'font-size')).toEqual([`${size / 2}px`, text])
      expect(await css(page, input(id), 'padding-left', 'padding-right', 'font-size')).toEqual([padding, padding, text])
      // The full field is the target: a press at its edge puts the caret in the input.
      await page.mouse.click(f.x + size / 2, f.y + 1)
      expect(await page.evaluate(() => document.activeElement?.closest('div[id]')?.id)).toBe(id)
    }
  })

  it('composer/grow: the field has the height of its text to 5 lines, then the text scrolls; the app can give 2 lines', async () => {
    const page = await client.open()
    for (const [id, line, control, most] of [['pointer', 20, 32, 5], ['touch', 22, 44, 5], ['two', 20, 32, 2]] as const) {
      for (let lines = 1; lines <= 7; lines++) {
        // The last line is empty: it also has its height.
        await page.fill(input(id), 'a\n'.repeat(lines - 1))
        expect([id, lines, await height(page, field(id))]).toEqual([id, lines, control + (Math.min(lines, most) - 1) * line])
        expect(await hidden(page, id)).toBe(Math.max(0, lines - most) * line)
      }
      await page.fill(input(id), '')
      expect(await height(page, field(id))).toBe(control)
    }
    // The input and its copy break the lines at the same places: also a word that is longer than the line, and many spaces.
    for (const text of ['The color is the same as in the video, and the handle is strong. '.repeat(2), 'a'.repeat(120), `One${' '.repeat(90)}two`, 'https://example.com/a-very-long-address/of-a-page?with=a-query']) {
      await page.fill(input('touch'), text)
      expect(await height(page, field('touch'))).toBeGreaterThan(44)
      expect([text, await hidden(page, 'touch')]).toEqual([text, 0])
    }
    // Above the keyboard of a phone: 40 % of the area in view, but not less than one line.
    for (const id of ['pointer', 'touch']) await page.fill(input(id), 'a\n'.repeat(6))
    for (const [view, heights] of [[200, [80, 80]], [60, [32, 44]], [720, [112, 132]]] as const) {
      await page.setViewportSize({ width: 1280, height: view })
      await expect.poll(async () => [await height(page, field('pointer')), await height(page, field('touch'))]).toEqual(heights)
    }
    // composer/motion: the field grows with no motion.
    expect([await style(page, field('touch'), 'transition-duration'), await style(page, input('touch'), 'transition-duration')]).toEqual(['0s', '0s'])
  })

  it('composer/grow: with a text size of 200 % of the user, the field and its lines grow, and no part of the text is cut', async () => {
    const page = await client.open()
    await page.evaluate(() => void (document.documentElement.style.fontSize = '200%'))
    expect([await height(page, field('pointer')), await height(page, field('touch')), await height(page, button('touch'))]).toEqual([48, 52, 44])
    expect(await hidden(page, 'touch')).toBe(0)
    await page.fill(input('touch'), 'a\n'.repeat(4))
    expect([await height(page, field('touch')), await hidden(page, 'touch')]).toEqual([5 * 44 + 8, 0])
    // The counter goes below the message: the message has the full width.
    await page.fill(input('small'), 'a'.repeat(1900))
    await fail(page, 'small', 'A comment cannot have a link. Remove the link.')
    await page.waitForSelector('#small [data-part="error"]')
    const [message, counter, f] = [await box(page, '#small [data-part="error"]'), await box(page, '#small [data-part="counter"]'), await box(page, field('small'))]
    expect(message.width).toBe(288 - 2 * 16.5)
    expect([counter.y, counter.x + counter.width, f.y]).toEqual([message.y + message.height, message.x + message.width, counter.y + counter.height])
  })

  it('composer/place: the field grows up, and a message shows above it: Send and the last line do not move', async () => {
    const page = await client.open()
    const places = async () => [await bottom(page, field('footer')), await bottom(page, button('footer')), await height(page, button('footer'))]
    expect(await places()).toEqual([560, 560, 44])
    await page.fill(input('footer'), 'One\nTwo\nThree')
    expect(await places()).toEqual([560, 560, 44])
    await fail(page, 'footer', 'A comment cannot have a link. Remove the link, and send the comment again.')
    await page.waitForSelector('#footer [data-part="error"]')
    expect(await places()).toEqual([560, 560, 44])
    // The message starts at the text of the field, and it is 6 px above the field.
    const [message, f] = [await box(page, '#footer [data-part="error"]'), await box(page, field('footer'))]
    expect([message.x - f.x, f.y - (message.y + message.height)]).toEqual([16.5, 0])
    expect(await style(page, '#footer [data-part="error"]', 'padding-bottom')).toBe('6px')
  })

  it('composer/hint: a long hint goes to a second line, and the hint is readable in the two themes', async () => {
    const page = await client.open()
    expect(await height(page, field('hint'))).toBeGreaterThan(44)
    expect(await hidden(page, 'hint')).toBe(0)
    // The number of lines of the app is for the text only.
    await page.fill(input('hint'), 'One\ntwo')
    expect(await height(page, field('hint'))).toBe(44)
    // The copy has the color of the text, thus the test gives it the color of the hint.
    for (const id of ['pointer', 'light']) {
      const hint = await style(page, input(id), 'color', '::placeholder')
      const text = await contrast(page, `#${id} [data-part="copy"]`)
      await page.locator(`#${id} [data-part="copy"]`).evaluate((el, color) => void ((el as HTMLElement).style.color = color), hint)
      expect(await contrast(page, `#${id} [data-part="copy"]`)).toBeGreaterThanOrEqual(4.5)
      expect(await contrast(page, `#${id} [data-part="copy"]`)).toBeLessThan(text)
    }
  })

  it('composer/focus: a ring of 2 px is directly around the field, with the mouse and with a key; an error keeps its edge', async () => {
    const page = await client.open()
    const ring = (id: string) => css(page, field(id), 'outline-style', 'outline-width', 'outline-offset', 'outline-color')
    expect((await ring('pointer'))[0]).toBe('none')
    await page.click(input('pointer'))
    expect(await ring('pointer')).toEqual(['solid', '2px', '0px', 'rgb(92, 163, 255)'])
    // The button is not active, but Tab goes to it, thus a screen reader reads the cause.
    await page.keyboard.press('Tab')
    expect([(await ring('pointer'))[0], await page.evaluate(() => document.activeElement?.tagName)]).toEqual(['none', 'BUTTON'])
    await page.keyboard.press('Tab')
    expect(await ring('touch')).toEqual(['solid', '2px', '0px', 'rgb(92, 163, 255)'])
    const edge = await style(page, field('error'), 'box-shadow')
    expect(edge).toMatch(/rgb\([\d, ]+\) 0px 0px 0px 1px inset$/)
    await page.click(input('error'))
    expect([await style(page, field('error'), 'box-shadow'), (await ring('error'))[0]]).toEqual([edge, 'solid'])
  })

  it('composer/forced-colors and composer/contrast: an edge in a system color, or in the color of a field line, shows the field', async () => {
    const page = await client.open()
    const color = (name: string) =>
      page.evaluate((role) => {
        const probe = document.body.appendChild(document.createElement('i'))
        probe.style.color = `var(--mono-color-role-${role})`
        const value = getComputedStyle(probe).color
        probe.remove()
        return value
      }, name)
    const shadow = (id: string) => style(page, field(id), 'box-shadow')
    expect(await shadow('pointer')).not.toContain(await color('field-line'))
    await page.emulateMedia({ contrast: 'more' })
    expect(await shadow('pointer')).toContain(`${await color('field-line')} 0px 0px 0px 1px inset`)
    // An error keeps its color.
    expect(await shadow('error')).toContain(`${await color('danger')} 0px 0px 0px 1px inset`)

    const system = await forceColors(page)
    const edge = () => css(page, field('pointer'), 'outline-style', 'outline-width', 'outline-offset', 'outline-color')
    expect(await edge()).toEqual(['solid', '1px', '-1px', system.ButtonText])
    // The focus ring takes the place of the edge.
    await page.click(input('pointer'))
    expect((await edge()).slice(0, 3)).toEqual(['solid', '2px', '0px'])
  })

  it('composer/direction: in right-to-left, Send is at the left, the hint is at the right, and a text has its own direction', async () => {
    const page = await client.open()
    const [cell, f, b] = [await box(page, '#rtl'), await box(page, field('rtl')), await box(page, button('rtl'))]
    expect([b.x, f.x - (b.x + b.width), f.x + f.width]).toEqual([cell.x, 8, cell.x + cell.width])
    const direction = () => style(page, input('rtl'), 'direction')
    // The icon points to the left.
    expect(await page.locator(`${button('rtl')} svg`).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a * Number(getComputedStyle(el).scale.split(' ')[0]?.replace('none', '1')))).toBe(-1)
    expect(await direction()).toBe('rtl')
    await page.fill(input('rtl'), 'Is it blue?')
    expect(await direction()).toBe('ltr')
    await page.fill(input('rtl'), '\u0647\u0644 \u0647\u064a \u0632\u0631\u0642\u0627\u0621\u061f')
    expect(await direction()).toBe('rtl')
  })

  it('composer/enter and composer/focus-stays: the keys of a mouse, the keys of a touch screen, and Enter on Send', async () => {
    const page = await client.open()
    await page.click(input('pointer'))
    await page.keyboard.type('One')
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('two')
    expect(await page.inputValue(input('pointer'))).toBe('One\ntwo')
    await page.keyboard.press('Enter')
    expect([await sent(page), await page.inputValue(input('pointer'))]).toEqual([['One\ntwo'], ''])
    // Enter and Space on the button: the focus goes to the field, and the key makes no text in it.
    for (const key of ['Enter', 'Space']) {
      await page.keyboard.type('Three')
      await page.keyboard.press('Tab')
      await page.keyboard.press(key)
      expect(await page.evaluate(() => [document.activeElement?.tagName, (document.activeElement as HTMLTextAreaElement).value])).toEqual(['TEXTAREA', ''])
    }
    // A press with the mouse: the field does not lose the focus.
    await page.evaluate(() => document.addEventListener('focusout', () => void Object.assign(window, { left: true })))
    await page.keyboard.type('Four')
    await page.click(button('pointer'))
    expect(await page.evaluate(() => [document.activeElement?.tagName, (window as unknown as { left?: boolean }).left])).toEqual(['TEXTAREA', undefined])
    expect(await sent(page)).toEqual(['One\ntwo', 'Three', 'Three', 'Four'])

    const phone = await client.open({ hasTouch: true, isMobile: true, width: 390 })
    await phone.tap(input('touch'))
    await phone.keyboard.type('One')
    await phone.keyboard.press('Enter')
    await phone.keyboard.type('two')
    expect([await sent(phone), await phone.inputValue(input('touch'))]).toEqual([[], 'One\ntwo'])
    await phone.tap(button('touch'))
    expect([await sent(phone), await phone.evaluate(() => document.activeElement?.tagName)]).toEqual([['One\ntwo'], 'TEXTAREA'])
  })

  it('composer/sending: the activity takes the place of the icon, Send keeps its look, and the text does not change', async () => {
    const page = await client.open()
    const look = () => css(page, button('wait'), 'opacity', 'background-color')
    const before = await look()
    await page.click(button('wait'))
    await page.waitForSelector('#wait [data-shown]')
    expect(await look()).toEqual(before)
    expect(await style(page, '#wait [data-part="icon"]', 'visibility')).toBe('hidden')
    const [spinner, b] = [await box(page, '#wait [data-shown] svg'), await box(page, button('wait'))]
    // The browser rounds the position of a turning element, thus the two centers can differ by a very small part of 1 px.
    expect(spinner.x + spinner.width / 2).toBeCloseTo(b.x + b.width / 2, 1)
    expect(spinner.y + spinner.height / 2).toBeCloseTo(b.y + b.height / 2, 1)
    await page.click(input('wait'))
    await page.keyboard.type(' And red.')
    await page.keyboard.press('Backspace')
    expect(await page.inputValue(input('wait'))).toBe('It is blue.')
    await page.evaluate(() => (window as unknown as { done: () => void }).done())
    await page.waitForFunction(() => document.querySelector<HTMLTextAreaElement>('#wait textarea')?.value === '')
    // The empty composer has the look of the disabled button, and its icon is there again.
    await expect.poll(() => css(page, button('wait'), 'opacity')).toEqual(['0.4'])
    expect(await style(page, '#wait [data-part="icon"]', 'visibility')).toBe('visible')
  })

  it('composer/error and composer/disabled: the icon and the edge in the danger color; the disabled opacity, and a cause that is readable', async () => {
    const page = await client.open()
    const role = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = 'var(--mono-color-role-danger)'
      return getComputedStyle(probe).color
    })
    expect(await style(page, field('error'), 'box-shadow')).toContain(role)
    const [icon, text] = [await box(page, '#error [data-part="error-icon"] svg'), await box(page, '#error [data-part="error"] > span:last-child')]
    expect([icon.width, icon.height, text.x - (icon.x + icon.width)]).toEqual([14, 14, 6])
    expect([await style(page, field('off'), 'opacity'), await style(page, button('off'), 'opacity'), await style(page, '#off [data-part="help"]', 'opacity')]).toEqual(['0.4', '0.4', '1'])
    expect(await contrast(page, '#off [data-part="help"]')).toBeGreaterThanOrEqual(4.5)
  })

  it('composer/motion: an error fades in, also with reduced motion', async () => {
    const page = await client.open()
    const names = page.evaluate(
      () =>
        new Promise((resolve) => {
          const look = () => {
            const moves = document.querySelector('#reduced [data-part="error"]')?.getAnimations() ?? []
            if (moves.length) resolve(moves.map((move) => Object.keys((move.effect as KeyframeEffect).getKeyframes()[0] ?? {}).filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k))))
            else requestAnimationFrame(look)
          }
          look()
        }),
    )
    await fail(page, 'reduced', 'Remove the link.')
    expect(await Promise.race([names, page.waitForTimeout(1500).then(() => 'no animation')])).toEqual([['opacity']])
    // Send does not scale during the press.
    const scales: string[] = []
    for (const id of ['pointer', 'reduced']) {
      await page.fill(input(id), 'One')
      await page.hover(button(id))
      await page.mouse.down()
      await page.waitForTimeout(200)
      scales.push(await style(page, button(id), 'scale'))
      await page.mouse.up()
    }
    expect(scales).toEqual(['0.96', '1'])
  })
})
