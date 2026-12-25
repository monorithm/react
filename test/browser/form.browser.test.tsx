// @vitest-environment node
// The browser test of the Form: the real CSS in a real Chrome. It measures the layout, the look, and the motion, and it
// does the actions of a real pointer. Each test name starts with the id of a clause of the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box, entrance, style } from './harness'

let client: Client

beforeAll(async () => {
  client = await openClient(
    {
      pointer: 'data-density="pointer" data-theme="dark" style="width:700px"',
      touch: 'data-density="touch" data-theme="light" style="width:358px"',
      rtl: 'data-density="pointer" dir="rtl" style="width:700px"',
      long: 'data-density="touch" data-theme="light" style="width:358px"',
    },
    `
import { Accordion } from '@monorithm/react/components/accordion'
import { Button } from '@monorithm/react/components/button'
import { Checkbox } from '@monorithm/react/components/checkbox'
import { Form, FormSection } from '@monorithm/react/components/form'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { TextField } from '@monorithm/react/components/text-field'
const names = ['name', 'email', 'street', 'city', 'plan', 'terms']
const check = (data: FormData) => Object.fromEntries(names.map((name) => [name, data.get(name) ? undefined : 'Give a value to continue.']))
const email = (value: string) => (!value || value.includes('@') ? null : 'Enter an email address, for example name@example.com.')
const form = (
  <Form validate={check} onSubmit={() => undefined} submitLabel="Save account" secondary={<Button variant="ghost" onClick={() => (document.body.dataset.cancel = 'pressed')}>Cancel</Button>}>
    {(errors) => (
      <>
        <FormSection title="Account" description="The name shows on your documents.">
          <TextField label="Name" name="name" error={errors.name} />
          <TextField label="Email" name="email" validate={email} error={errors.email} />
        </FormSection>
        <FormSection title="Delivery">
          <TextField label="Street" name="street" error={errors.street} />
          <TextField label="City" name="city" error={errors.city} />
          <RadioGroup label="Plan" name="plan" error={errors.plan}>
            <Radio value="week" label="Each week" />
            <Radio value="month" label="Each month" />
          </RadioGroup>
          <Checkbox label="I accept the terms" name="terms" error={errors.terms} />
        </FormSection>
      </>
    )}
  </Form>
)
// Fourteen fields, a group that is higher than the window, a field in a closed section, and a second action that sends.
const more = Array.from({ length: 14 }, (_, i) => 'field' + (i + 1))
const sends = (action) => (document.body.dataset.sent = (document.body.dataset.sent ?? '') + action + ' ')
const long = (
  <Form
    validate={(data) => (data.get('field1') === 'send' ? {} : Object.fromEntries([...more, 'country', 'tax'].map((name) => [name, data.get(name) ? undefined : 'Give a value.'])))}
    onSubmit={() => sends('publish')}
    submitLabel="Publish"
    secondary={<Button type="submit" formNoValidate onClick={() => sends('draft')}>Save as a draft</Button>}
  >
    {(errors) => (
      <>
        {more.map((name) => <TextField key={name} label={name} name={name} error={errors[name]} />)}
        <RadioGroup label="Country" name="country" error={errors.country}>
          {Array.from({ length: 16 }, (_, i) => <Radio key={i} value={String(i)} label={'Country ' + i} />)}
        </RadioGroup>
        <Accordion items={[{ value: 'more', title: 'More', panel: <TextField label="Tax number" name="tax" error={errors.tax} /> }]} />
      </>
    )}
  </Form>
)
const cells = { pointer: form, touch: form, rtl: form, long }
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const SUMMARY = '[data-part="summary"]'
const SAVE = 'button[type="submit"]'
const CHECKBOX = '[role="checkbox"]'

/** One page with one of the forms. The others are not on the page. */
async function open(id: string, options?: Parameters<Client['open']>[0]): Promise<Page> {
  const page = await client.open(options)
  await page.addStyleTag({ content: `body > div:not(#${id}) { display: none }` })
  return page
}
const phone = () => open('touch', { width: 390, height: 700, hasTouch: true })

/** Sends the empty form, and waits for the summary. */
async function send(page: Page, id: string) {
  await page.click(`#${id} ${SAVE}`)
  await page.waitForSelector(`#${id} ${SUMMARY}`)
}

/** The computed color of a token in a cell. */
const color = (page: Page, id: string, token: string) =>
  page.locator(`#${id}`).evaluate((cell, name) => {
    const probe = cell.appendChild(document.createElement('i'))
    probe.style.color = `var(--mono-color-role-${name})`
    const value = getComputedStyle(probe).color
    probe.remove()
    return value
  }, token)

/** The element with the focus. */
const active = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement).dataset.part ?? document.activeElement?.role)
/** Two frames: React and the layout are complete. */
const frames = (page: Page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))

describe.concurrent('Form in Chrome', () => {
  it('form/column: one column, 560 px wide or less, with 16 px between two fields for pointer and 20 px for touch', async () => {
    const page = await client.open()
    for (const [id, width, gap] of [['pointer', 560, 16], ['touch', 358, 20]] as const) {
      const [name, mail] = [await box(page, `#${id} [data-mono="text-field"]`), await box(page, `#${id} [data-mono="text-field"] >> nth=1`)]
      expect((await box(page, `#${id} [data-mono="form"]`)).width).toBe(width)
      expect([name.width, mail.width, mail.x]).toEqual([width, width, name.x])
      expect(mail.y - (name.y + name.height)).toBeCloseTo(gap, 0)
    }
  })

  it('form/section-look: the title, the line of text 6 px below it, and 32 px between two sections', async () => {
    const page = await open('pointer')
    const [title, text] = ['#pointer [data-part="section-title"]', '#pointer [data-part="section-text"]']
    const [first, second] = [await box(page, '#pointer [data-part="section"]'), await box(page, '#pointer [data-part="section"] >> nth=1')]
    const [titleBox, textBox] = [await box(page, title), await box(page, text)]
    expect(textBox.y - (titleBox.y + titleBox.height)).toBeCloseTo(6, 0)
    expect(second.y - (first.y + first.height)).toBeCloseTo(32, 0)
    expect([await style(page, title, 'font-size'), await style(page, title, 'font-weight')]).toEqual(['16px', '500'])
    expect(await style(page, title, 'color')).toBe(await color(page, 'pointer', 'fg-strong'))
    expect(await style(page, text, 'color')).toBe(await color(page, 'pointer', 'fg-muted'))
  })

  it('form/summary-look, form/summary-target: the soft danger fill, the large radius, the icon, the underlined label, and the height of each error', async () => {
    const page = await client.open()
    for (const [id, height] of [['pointer', 24], ['touch', 44]] as const) {
      await send(page, id)
      const at = `#${id} ${SUMMARY}`
      expect(await style(page, at, 'background-color')).toBe(await color(page, id, 'danger-soft'))
      expect(await style(page, at, 'border-radius')).toBe(await style(page, at, '--mono-radius-lg'))
      expect(await style(page, `${at} svg`, 'color')).toBe(await color(page, id, 'danger-text'))
      const label = `${at} [data-part="error-label"]`
      expect([await style(page, label, 'font-weight'), await style(page, label, 'text-decoration-line')]).toEqual(['500', 'underline'])
      const [icon, title, name, text] = [
        await box(page, `${at} svg`),
        await box(page, `${at} [data-part="summary-title"]`),
        await box(page, label),
        await box(page, `${label} + span`),
      ]
      expect(icon.x + icon.width).toBeLessThan(title.x)
      expect(icon.y + icon.height / 2).toBeCloseTo(title.y + title.height / 2, 0)
      expect(name.x + name.width).toBeLessThan(text.x)
      const rows = await page.locator(`#${id} [data-part="error-button"]`).evaluateAll((all) => all.map((row) => row.getBoundingClientRect().height))
      expect(rows).toHaveLength(6)
      expect(Math.min(...rows)).toBeGreaterThanOrEqual(height)
    }
  })

  it('form/summary-field: from the last error, the page goes to the field, and the bar at the bottom does not cover it', async () => {
    const page = await phone()
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.tap(`#touch ${SAVE}`)
    await page.waitForSelector(`#touch ${SUMMARY}`)
    // The page is at the summary.
    expect((await box(page, `#touch ${SUMMARY}`)).y).toBeGreaterThanOrEqual(0)
    for (const [row, field] of [['nth=5', '[data-mono="checkbox"]'], ['nth=0', '[data-mono="text-field"]']] as const) {
      await page.locator(`#touch [data-part="error-button"] >> ${row}`).tap()
      const [at, bar] = [await box(page, `#touch ${field}`), await box(page, '#touch [data-mono="action-bar"]')]
      expect(at.y).toBeGreaterThanOrEqual(0)
      expect(at.y + at.height).toBeLessThanOrEqual(bar.y)
      expect(await page.locator(`#touch ${field}`).first().evaluate((root) => root.contains(document.activeElement))).toBe(true)
    }
  })

  it('form/summary, form/summary-field, form/motion, form/enter: a form that is higher than the window', async ({ expect }) => {
    const page = await open('long', { width: 390, height: 500, hasTouch: true })
    await page.addStyleTag({ content: 'html { scroll-behavior: smooth }' })
    // The positions of the page in the frames after the press: the start and the summary, and no position between them.
    await page.evaluate(() => {
      scrollTo({ top: 99999, behavior: 'instant' })
      const seen = new Set([Math.round(scrollY)])
      const read = () => {
        seen.add(Math.round(scrollY))
        document.body.dataset.seen = String(seen.size)
        requestAnimationFrame(read)
      }
      read()
    })
    await page.tap('#long [data-variant="primary"]')
    await page.waitForSelector(`#long ${SUMMARY}`)
    await page.waitForTimeout(600)
    expect(await page.locator('body').getAttribute('data-seen')).toBe('2')
    const title = await box(page, '#long [data-part="summary-title"]')
    expect([title.y >= 0, title.y + title.height <= 500, await active(page)]).toEqual([true, true, 'summary'])
    // The full group does not fit: its label and its first option are in view.
    const error = (label: string) => page.locator('#long [data-part="error-button"]', { hasText: label })
    await error('Country').tap()
    const [label, option] = [await box(page, '#long [data-mono="radio-group"] [data-part="label"]'), await box(page, '#long [role="radio"]')]
    expect([label.y >= 0, option.y + option.height < 400, await active(page)]).toEqual([true, true, 'radio'])
    // The section of the last field opens.
    await error('Tax number').tap()
    const tax = await page.locator('#long input[name="tax"]').evaluate((el) => ({ focus: el === document.activeElement, y: el.getBoundingClientRect().y, height: el.getBoundingClientRect().height }))
    expect([tax.focus, tax.y > 0, tax.height > 40, tax.y + tax.height < 500]).toEqual([true, true, true, true])
    // Enter is the primary action, and not the first action that sends.
    await page.fill('#long input[name="field1"]', 'send')
    await page.keyboard.press('Enter')
    await expect.poll(() => page.locator('body').getAttribute('data-sent')).toBe('publish ')
  })

  it('form/press: no error moves an action or a field away from the pointer during the press', async () => {
    const page = await open('pointer')
    // The button becomes a little smaller during the press. Its center stays.
    const center = async (at: string) => {
      const target = await box(page, `#pointer ${at}`)
      return { x: target.x + target.width / 2, y: target.y + target.height / 2 }
    }
    const press = async (at: string) => {
      const before = await center(at)
      await page.mouse.move(before.x, before.y)
      await page.mouse.down()
      await frames(page)
      expect((await center(at)).y).toBeCloseTo(before.y, 0)
      await page.mouse.up()
    }
    // The form finds the error of the empty name, and the field finds the error of the email.
    await page.focus('#pointer input[name="name"]')
    await press(CHECKBOX)
    await page.waitForSelector(`#pointer ${CHECKBOX}[aria-checked="true"]`)
    await page.waitForSelector('#pointer input[name="name"][aria-invalid="true"]')
    await page.fill('#pointer input[name="email"]', 'sam')
    await press('[data-variant="ghost"]')
    await page.waitForSelector('body[data-cancel]', { state: 'attached' })
    await page.fill('#pointer input[name="email"]', 'alex')
    await press(SAVE)
    await page.waitForSelector(`#pointer ${SUMMARY}`)
    expect(await active(page)).toBe('summary')
  })

  it('form/press: one tap on a field or on an action operates, also when the focus is in a field with an error', async () => {
    const page = await phone()
    await page.focus('#touch input[name="name"]')
    await page.tap(`#touch ${CHECKBOX}`)
    await page.waitForSelector(`#touch ${CHECKBOX}[aria-checked="true"]`)
    await page.fill('#touch input[name="email"]', 'sam')
    await page.tap('#touch [data-variant="ghost"]')
    await page.waitForSelector('body[data-cancel]', { state: 'attached' })
    await page.fill('#touch input[name="email"]', 'alex')
    await page.tap(`#touch ${SAVE}`)
    await page.waitForSelector(`#touch ${SUMMARY}`)
    expect(await active(page)).toBe('summary')
  })

  it('form/actions: at the end side with the primary action last, 18 px below a line of 1 px', async () => {
    const page = await open('pointer')
    const bar = '#pointer [data-mono="action-bar"]'
    const [area, save, cancel] = [await box(page, bar), await box(page, `#pointer ${SAVE}`), await box(page, '#pointer [data-variant="ghost"]')]
    expect(save.x + save.width).toBeCloseTo(area.x + area.width, 0)
    expect(cancel.x + cancel.width).toBeLessThan(save.x)
    expect(save.y - area.y).toBeCloseTo(19, 0)
    expect(await style(page, bar, 'border-top-width')).toBe('1px')
    expect(await style(page, bar, 'border-top-color')).toBe(await color(page, 'pointer', 'line-subtle'))
  })

  it('form/actions-phone: at 390 px, in one column at the bottom edge, with the primary action first', async () => {
    const page = await phone()
    const at = async () => [await box(page, '#touch [data-mono="action-bar"]'), await box(page, `#touch ${SAVE}`), await box(page, '#touch [data-variant="ghost"]')] as const
    const [bar, save, cancel] = await at()
    expect(bar.y + bar.height).toBeCloseTo(700, 0)
    expect(save.y + save.height).toBeLessThan(cancel.y)
    // The actions have the width of the fields.
    const field = await box(page, '#touch [data-mono="text-field"]')
    expect([save.x, save.width, cancel.width]).toEqual([field.x, field.width, field.width])
    await page.evaluate(() => scrollTo(0, 120))
    expect((await at())[0].y).toBeCloseTo(bar.y, 0)
    // A form that is higher than its fields has the free space above the actions.
    await page.locator('#touch form').evaluate((el) => {
      el.style.minHeight = '3000px'
      scrollTo(0, 9999)
    })
    const [form, end] = [await box(page, '#touch form'), (await at())[0]]
    expect(end.y + end.height).toBeCloseTo(form.y + form.height, 0)
  })

  it('form/focus: after a send with the keyboard, the focus ring shows on the summary, and then on the first error', async () => {
    const page = await open('pointer')
    await page.focus('#pointer input[name="name"]')
    await page.keyboard.press('Enter')
    await page.waitForSelector(`#pointer ${SUMMARY}`)
    for (const part of ['summary', 'error-button']) {
      expect(await active(page)).toBe(part)
      const at = `#pointer [data-part="${part}"]`
      expect([await style(page, at, 'outline-style'), await style(page, at, 'outline-width')]).toEqual(['solid', '2px'])
      expect(await style(page, at, 'outline-color')).toBe(await color(page, 'pointer', 'ring'))
      await page.keyboard.press('Tab')
    }
  })

  it('form/direction: in right-to-left, the icon is at the right, and the primary action is the leftmost', async () => {
    const page = await open('rtl')
    await send(page, 'rtl')
    const [icon, title] = [await box(page, `#rtl ${SUMMARY} svg`), await box(page, '#rtl [data-part="summary-title"]')]
    expect(icon.x).toBeGreaterThan(title.x + title.width)
    const [bar, save, cancel] = [await box(page, '#rtl [data-mono="action-bar"]'), await box(page, `#rtl ${SAVE}`), await box(page, '#rtl [data-variant="ghost"]')]
    expect(save.x).toBeCloseTo(bar.x, 0)
    expect(save.x + save.width).toBeLessThan(cancel.x)
  })

  it('form/motion and form/motion-reduced: the summary fades in 150 ms and does not move, and has no animation with reduced motion', async () => {
    const page = await open('pointer')
    const values = await entrance(page, `#pointer ${SUMMARY}`, () => page.click(`#pointer ${SAVE}`))
    expect(values.opacity).toBe('0')
    expect(Object.keys(values).filter((key) => /transform|translate|scale|height|inset|margin/i.test(key))).toEqual([])
    const motion = async (at: Page) => [await style(at, `#pointer ${SUMMARY}`, 'transition-property'), await style(at, `#pointer ${SUMMARY}`, 'transition-duration')]
    expect(await motion(page)).toEqual(['opacity', '0.15s'])
    const reduced = await open('pointer', { reducedMotion: 'reduce' })
    await send(reduced, 'pointer')
    expect(await reduced.locator(`#pointer ${SUMMARY}`).evaluate((summary) => summary.getAnimations().length)).toBe(0)
    expect(await motion(reduced)).toEqual(['opacity', '0s'])
    expect(await style(reduced, `#pointer ${SUMMARY}`, 'opacity')).toBe('1')
  })
})
