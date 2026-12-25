// @vitest-environment node
// The browser test of the Checkbox and the Radio group: the real CSS in a real Chrome. It measures the clauses that
// jsdom cannot compute: the sizes of the densities, the target, the colors of the states, the direction, the focus
// ring, and the motion. Each test name starts with the id of a clause of ir/contracts/checkbox.json or
// ir/contracts/radio-group.json.
import type { Browser, Page } from 'playwright-core'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Checkbox } from '@monorithm/react/components/checkbox/checkbox'
import { Switch } from '@monorithm/react/components/switch/switch'
import { RadioGroup } from '@monorithm/react/components/radio-group/radio-group'
import { Radio } from '@monorithm/react/components/radio-group/radio-group.radio'
import { contrast } from './contrast'
import { box, cell, openPage, style } from './harness'

let browser: Browser
let page: Page

const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>)
const checks = (
  <>
    <Checkbox label="Off" />
    <Checkbox label="On" defaultChecked />
    <Checkbox label="Mixed" mixed />
    <Checkbox label="Disabled" disabled disabledReason="Not possible in this view" />
  </>
)
const list = (
  <RadioGroup label="Delivery" defaultValue="standard">
    <Radio value="pickup" label="Pickup" />
    <Radio value="standard" label="Standard" />
    <Radio value="courier" label="Courier" disabled disabledReason="Not available in your area at this time" />
  </RadioGroup>
)
const cards = (
  <RadioGroup label="Delivery, cards" variant="cards" defaultValue="standard">
    <Radio value="pickup" label="Pickup" description="At the shop" detail="Free" />
    <Radio value="standard" label="Standard" description="In 3 days" detail="$25.00" />
  </RadioGroup>
)
const errors = (
  <>
    <Checkbox label="Off" error="Select this option" />
    <Checkbox label="On" defaultChecked error="Select this option" />
    <Switch label="Alerts" error="Try again" />
    <Switch label="Sounds" defaultChecked error="Try again" />
    <RadioGroup label="Size" defaultValue="m" error="Select a size">
      <Radio value="s" label="Small" />
      <Radio value="m" label="Medium" />
      <Radio value="l" label="Large" disabled />
    </RadioGroup>
    <RadioGroup label="Plan" variant="cards" defaultValue="month" error="Select a plan">
      <Radio value="month" label="Monthly" />
      <Radio value="year" label="Yearly" />
      <Radio value="team" label="Team" disabled />
    </RadioGroup>
  </>
)

beforeAll(async () => {
  const body = [
    // The first cell has the first focusable element: the focus test presses Tab one time.
    cell('focus', 'data-density="pointer"', html(<Checkbox label="First" />)),
    ...(['pointer', 'touch'] as const).map((d) => cell(`checks-${d}`, `data-density="${d}"`, html(checks))),
    cell('checks-light', 'data-density="pointer" data-theme="light"', html(checks)),
    cell('checks-rtl', 'data-density="pointer" dir="rtl"', html(<Checkbox label="Right to left" />)),
    ...(['pointer', 'touch'] as const).flatMap((d) =>
      (['ltr', 'rtl'] as const).map((dir) =>
        cell(`nested-${d}-${dir}`, `data-density="${d}" dir="${dir}"`, html([<Checkbox key="all" className="parent" label="All files" mixed />, <Checkbox key="one" className="child" nested label="Report" />])),
      ),
    ),
    cell('switch-off', 'data-density="pointer"', html(<Switch label="Courier delivery" disabled disabledReason="Not available in your area at this time" />)),
    cell('cards-off', 'data-density="pointer"', html(<RadioGroup label="Plan" variant="cards"><Radio value="team" label="Team" detail="$25.00" disabled disabledReason="Not available at this time" /></RadioGroup>)),
    ...(['pointer', 'touch'] as const).map((d) => cell(`list-${d}`, `data-density="${d}"`, html(list))),
    cell('cards', 'data-density="pointer"', html(cards)),
    cell('cards-rtl', 'data-density="pointer" dir="rtl"', html(cards)),
    cell('cards-light', 'data-density="pointer" data-theme="light"', `<div style="background:var(--mono-color-role-bg)">${html(cards)}</div>`),
    cell('errors', 'data-density="pointer"', html(errors)),
    cell('errors-light', 'data-density="pointer" data-theme="light"', html(errors)),
    cell('list-rtl', 'data-density="pointer" dir="rtl"', html(list)),
  ].join('')
  ;({ browser, page } = await openPage(body))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
}, 60_000)

afterAll(async () => {
  await browser?.close()
})

const cb = (cellId: string, name: string) => `#${cellId} label:has-text("${name}") [role="checkbox"]`
const mark = (cellId: string, name: string) => `${cb(cellId, name)} [data-part="mark"]`
const radio = (cellId: string, name: string) => `#${cellId} label:has-text("${name}") [role="radio"]`
const dot = (cellId: string, name: string) => `${radio(cellId, name)} [data-part="dot"]`
const option = (cellId: string, name: string) => `#${cellId} label:has-text("${name}")`
/** The element with the label of a control, and the element with its help text or its cause. Two cells can have the same ids, thus the search is in the cell. */
const partOf = (attribute: string) => async (control: string) => `${control.split(' ')[0]} [id="${await page.locator(control).first().getAttribute(attribute)}"]`
const labelOf = partOf('aria-labelledby')
const reasonOf = partOf('aria-describedby')

describe('Checkbox in Chrome', () => {
  it('checkbox/density: the box is 16 px for pointer and 20 px for touch; the radius is a quarter of the box', async () => {
    const p = await box(page, cb('checks-pointer', 'Off'))
    const t = await box(page, cb('checks-touch', 'Off'))
    expect([p.width, p.height, t.width, t.height]).toEqual([16, 16, 20, 20])
    expect(await style(page, cb('checks-pointer', 'Off'), 'border-top-left-radius')).toBe('4px')
    expect(await style(page, cb('checks-touch', 'Off'), 'border-top-left-radius')).toBe('5px')
  })

  it('checkbox/target: the row is 24 px high or more for pointer, 44 px or more for touch', async () => {
    expect((await box(page, option('checks-pointer', 'Off'))).height).toBeGreaterThanOrEqual(24)
    expect((await box(page, option('checks-touch', 'Off'))).height).toBeGreaterThanOrEqual(44)
  })

  it('checkbox/on-sign: off has the surface fill and the field line; on has the accent fill and the mark', async () => {
    expect(await style(page, cb('checks-pointer', 'Off'), 'background-color')).toBe('rgb(20, 20, 20)')
    expect(await style(page, cb('checks-pointer', 'Off'), 'border-top-color')).toBe('rgb(107, 107, 107)')
    expect(await style(page, cb('checks-pointer', 'Off'), 'border-top-width')).toBe('1px')
    expect(await style(page, mark('checks-pointer', 'Off'), 'scale')).toBe('0')
    expect(await style(page, cb('checks-pointer', 'On'), 'background-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, mark('checks-pointer', 'On'), 'scale')).toBe('1')
    expect(await style(page, mark('checks-pointer', 'On'), 'color')).toBe('rgb(10, 10, 10)')
    expect(await style(page, `${mark('checks-pointer', 'On')} path`, 'stroke-width')).toBe('2px')
    expect(await style(page, cb('checks-light', 'Off'), 'border-top-color')).toBe('rgb(138, 138, 138)')
    expect(await style(page, cb('checks-light', 'On'), 'background-color')).toBe('rgb(31, 111, 224)')
  })

  it('checkbox/mixed: a mixed checkbox has the accent fill and shows its mark', async () => {
    expect(await style(page, cb('checks-pointer', 'Mixed'), 'background-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, mark('checks-pointer', 'Mixed'), 'scale')).toBe('1')
  })

  it('checkbox/disabled: the box and the label have the opacity 0.4; the cause stays readable', async () => {
    const off = cb('checks-pointer', 'Disabled')
    expect([await style(page, off, 'opacity'), await style(page, await labelOf(off), 'opacity')]).toEqual(['0.4', '0.4'])
    expect(await style(page, await reasonOf(off), 'opacity')).toBe('1')
    // The label of the other options does not change.
    expect(await style(page, await labelOf(cb('checks-pointer', 'Off')), 'opacity')).toBe('1')
  })

  it('checkbox/nested: the box of an option starts at the label of its parent, in the two densities and directions', async () => {
    for (const d of ['pointer', 'touch']) {
      const [parent, child] = [await box(page, await labelOf(`#nested-${d}-ltr .parent [role="checkbox"]`)), await box(page, `#nested-${d}-ltr .child [role="checkbox"]`)]
      expect(child.x).toBeCloseTo(parent.x, 0)
      const [name, option] = [await box(page, await labelOf(`#nested-${d}-rtl .parent [role="checkbox"]`)), await box(page, `#nested-${d}-rtl .child [role="checkbox"]`)]
      expect(option.x + option.width).toBeCloseTo(name.x + name.width, 0)
    }
  })

  it('checkbox/focus: Tab shows the ring on the box: 2 px in the ring color, 2 px from the box', async () => {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('checkbox')
    expect(await style(page, cb('focus', 'First'), 'outline-width')).toBe('2px')
    expect(await style(page, cb('focus', 'First'), 'outline-offset')).toBe('2px')
    expect(await style(page, cb('focus', 'First'), 'outline-color')).toBe('rgb(92, 163, 255)')
  })

  it('checkbox/direction: in right-to-left, the box is at the right of the label', async () => {
    const b = await box(page, cb('checks-rtl', 'Right to left'))
    const l = await box(page, '#checks-rtl label span:text("Right to left")')
    expect(b.x).toBeGreaterThan(l.x + l.width)
    expect(b.x - (l.x + l.width)).toBe(10)
  })

  it('checkbox/motion: the mark grows with spring-control in 248 ms; with reduced motion it has no transition', async () => {
    expect(await style(page, mark('checks-pointer', 'On'), 'transition-duration')).toBe('0.248s')
    expect(await style(page, mark('checks-pointer', 'On'), 'transition-timing-function')).toMatch(/^linear\(0 0%, .*, 1 100%\)$/)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await style(page, mark('checks-pointer', 'On'), 'transition-property')).toBe('none')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })
})

describe('Radio group in Chrome', () => {
  it('radio-group/density: the ring is 16 px for pointer and 20 px for touch; the dot is 0.375 of the ring', async () => {
    const rp = await box(page, radio('list-pointer', 'Standard'))
    const rt = await box(page, radio('list-touch', 'Standard'))
    expect([rp.width, rt.width]).toEqual([16, 20])
    const dp = await box(page, dot('list-pointer', 'Standard'))
    const dt = await box(page, dot('list-touch', 'Standard'))
    expect([dp.width, dt.width]).toEqual([6, 7.5])
    expect(await style(page, radio('list-pointer', 'Standard'), 'border-top-left-radius')).toBe('999px')
  })

  it('radio-group/target: the row is 24 px high or more for pointer, 44 px or more for touch', async () => {
    expect((await box(page, option('list-pointer', 'Pickup'))).height).toBeGreaterThanOrEqual(24)
    expect((await box(page, option('list-touch', 'Pickup'))).height).toBeGreaterThanOrEqual(44)
  })

  it('radio-group/selected-sign: the selected option has the accent border and the accent dot', async () => {
    expect(await style(page, radio('list-pointer', 'Pickup'), 'border-top-color')).toBe('rgb(107, 107, 107)')
    expect(await style(page, dot('list-pointer', 'Pickup'), 'scale')).toBe('0')
    expect(await style(page, radio('list-pointer', 'Standard'), 'border-top-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, dot('list-pointer', 'Standard'), 'scale')).toBe('1')
    expect(await style(page, dot('list-pointer', 'Standard'), 'background-color')).toBe('rgb(92, 163, 255)')
  })

  it('radio-group/selected-sign: a selected card has the accent border and the accent tint', async () => {
    expect(await style(page, option('cards', 'Pickup'), 'border-top-color')).toBe('rgb(46, 46, 46)')
    expect(await style(page, option('cards', 'Standard'), 'border-top-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, option('cards', 'Standard'), 'background-image')).toContain('rgba(92, 163, 255, 0.14)')
    expect(await style(page, option('cards', 'Standard'), 'border-top-left-radius')).toBe('12px')
    expect(await style(page, option('cards', 'Standard'), 'padding-top')).toBe('14px')
    expect(await style(page, option('cards', 'Standard'), 'padding-left')).toBe('16px')
  })

  it('radio-group/contrast: the label, the description, and the detail of a selected card have a contrast of 4.5 to 1 or more', async () => {
    const low: string[] = []
    for (const id of ['cards', 'cards-light']) {
      for (const text of ['Standard', 'In 3 days', '$25.00']) {
        const c = await contrast(page, `#${id} label:has-text("Standard") span:text-is("${text}")`)
        if (c < 4.5) low.push(`${id} ${text}: ${c.toFixed(2)}`)
      }
    }
    expect(low).toEqual([])
  })

  it('radio-group/disabled: the ring, the label, and the detail have the opacity 0.4; the cause stays readable', async () => {
    for (const off of [radio('list-pointer', 'Courier'), radio('cards-off', 'Team')]) {
      expect([await style(page, off, 'opacity'), await style(page, await labelOf(off), 'opacity')]).toEqual(['0.4', '0.4'])
      expect(await style(page, await reasonOf(off), 'opacity')).toBe('1')
    }
    expect(await style(page, '#cards-off [data-part="detail"]', 'opacity')).toBe('0.4')
    expect(await style(page, await labelOf(radio('list-pointer', 'Standard')), 'opacity')).toBe('1')
  })

  it('switch/disabled: the track and the label have the opacity 0.4; the cause stays readable', async () => {
    const off = '#switch-off [role="switch"]'
    expect([await style(page, off, 'opacity'), await style(page, await labelOf(off), 'opacity')]).toEqual(['0.4', '0.4'])
    expect(await style(page, await reasonOf(off), 'opacity')).toBe('1')
  })

  it('radio-group/label: the small size, the strong weight, and the secondary color, 6 px above the first option or card', async () => {
    for (const id of ['list-pointer', 'cards']) {
      const name = `#${id} [data-part="label"]`
      expect([await style(page, name, 'font-size'), await style(page, name, 'font-weight')]).toEqual(['13px', '500'])
      expect(await style(page, name, 'color')).toBe(await style(page, name, '--mono-color-role-fg-2').then((hex) => `rgb(${(hex.match(/[0-9a-f]{2}/g) as string[]).map((n) => Number.parseInt(n, 16)).join(', ')})`))
      const [label, option] = [await box(page, name), await box(page, `#${id} label`)]
      expect(option.y - (label.y + label.height)).toBeCloseTo(6, 0)
    }
  })

  it('radio-group/direction: in right-to-left, the ring is at the right of the label, and the detail at the left', async () => {
    const r = await box(page, radio('list-rtl', 'Pickup'))
    const l = await box(page, '#list-rtl label span:text("Pickup")')
    expect(r.x - (l.x + l.width)).toBe(10)
    const card = await box(page, option('cards-rtl', 'Standard'))
    const detail = await box(page, '#cards-rtl label:has-text("Standard") [data-part="detail"]')
    expect(detail.x - card.x).toBe(16 + 1)
  })

  it('radio-group/focus: keyboard focus on a card shows the ring on the full card', async () => {
    await page.keyboard.press('Tab')
    await page.locator(radio('cards', 'Standard')).focus()
    expect(await style(page, option('cards', 'Standard'), 'outline-width')).toBe('2px')
    expect(await style(page, option('cards', 'Standard'), 'outline-color')).toBe('rgb(92, 163, 255)')
    expect(await style(page, radio('cards', 'Standard'), 'outline-style')).toBe('none')
  })

  it('radio-group/motion: the dot grows with spring-control; after a key, with spring-quick; reduced motion stops it', async () => {
    expect(await style(page, dot('list-pointer', 'Standard'), 'transition-duration')).toBe('0.248s')
    // The static page has no React events: the test sets the attribute that a key sets (the jsdom test covers the key).
    await page.evaluate(() => document.querySelector('#list-pointer [role="radiogroup"]')?.setAttribute('data-input', 'keyboard'))
    expect(await style(page, dot('list-pointer', 'Standard'), 'transition-duration')).toBe('0.186s')
    expect(await style(page, dot('list-pointer', 'Standard'), 'transition-timing-function')).toMatch(/^linear\(0 0%, .*, 1 100%\)$/)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await style(page, dot('list-pointer', 'Standard'), 'transition-property')).toBe('none')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })
})

describe('The error of a choice in Chrome', () => {
  const themes = [
    ['errors', 'rgb(242, 85, 90)', 'rgb(255, 123, 127)', 'rgb(107, 107, 107)'],
    ['errors-light', 'rgb(217, 58, 64)', 'rgb(196, 47, 53)', 'rgb(138, 138, 138)'],
  ] as const

  it.each(themes)('checkbox/error: the danger border, off and on, and the text with its icon (%s)', async (id, danger, text) => {
    for (const name of ['Off', 'On']) {
      expect(await style(page, cb(id, name), 'border-top-color')).toBe(danger)
      const message = `#${id} label:has-text("${name}") [data-part="error"]`
      expect(await style(page, message, 'color')).toBe(text)
      const icon = await box(page, `${message} svg`)
      expect([icon.width, icon.height]).toEqual([14, 14])
      expect((await box(page, `${message} > span:last-child`)).x - (icon.x + icon.width)).toBe(6)
    }
  })

  it.each(themes)('switch/error: the ring of the track is danger, off and on (%s)', async (id, danger, text) => {
    for (const name of ['Alerts', 'Sounds']) {
      expect(await style(page, `#${id} label:has-text("${name}") [role="switch"]`, 'box-shadow')).toContain(`${danger} 0px 0px 0px 1px inset`)
      expect(await style(page, `#${id} label:has-text("${name}") [data-part="error"]`, 'color')).toBe(text)
    }
  })

  it.each(themes)('radio-group/error: the danger border on each available ring or card (%s)', async (id, danger, _text, line) => {
    for (const name of ['Small', 'Medium']) expect(await style(page, radio(id, name), 'border-top-color')).toBe(danger)
    expect(await style(page, radio(id, 'Large'), 'border-top-color')).toBe(line)
    for (const name of ['Monthly', 'Yearly']) expect(await style(page, option(id, name), 'border-top-color')).toBe(danger)
    expect(await style(page, option(id, 'Team'), 'border-top-color')).not.toBe(danger)
  })

  it('radio-group/help: the message is 6 px below the last option', async () => {
    const last = await box(page, option('errors', 'Large'))
    const message = await box(page, '#errors [role="radiogroup"] > [data-part="error"]')
    expect(message.y - (last.y + last.height)).toBe(6)
  })
})
