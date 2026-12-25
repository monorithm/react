// The browser test of the choices and the Code entry in a form: the Checkbox, the Switch, the Radio group, the Segmented
// control, and the Code entry in a real Chrome. jsdom cannot show the sequence of a reset, the check of the browser before
// the form sends, and the loss of the focus of a disabled input.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'

let client: Client

beforeAll(async () => {
  client = await openClient(
    { form: 'data-density="pointer"', code: '', options: '' },
    `
import { useState } from 'react'
import { Checkbox } from '@monorithm/react/components/checkbox'
import { CodeEntry } from '@monorithm/react/components/code-entry'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { Switch } from '@monorithm/react/components/switch'

const periods = [{ value: '7d', label: '7d' }, { value: '30d', label: '30d' }, { value: '1y', label: '1y' }]
const Form = () => (
  <form onSubmit={(event) => { event.preventDefault(); document.body.dataset.sent = 'yes' }}>
    <Checkbox label="Copy" name="copy" defaultChecked required />
    <Switch label="Alerts" name="alerts" />
    <RadioGroup label="Size" name="size" defaultValue="m" required>
      <Radio value="s" label="Small" />
      <Radio value="m" label="Medium" />
      <Radio value="l" label="Large" />
    </RadioGroup>
    <RadioGroup label="Color" name="color" required>
      <Radio value="red" label="Red" />
      <Radio value="blue" label="Blue" />
    </RadioGroup>
    <SegmentedControl label="Period" name="period" segments={periods} defaultValue="30d" />
    <CodeEntry label="Code" name="code" defaultValue="12" required />
    <button type="reset">Reset</button>
    <button type="submit">Send</button>
  </form>
)
const Code = () => {
  const [busy, setBusy] = useState(false)
  return (
    <>
      <CodeEntry label="Code" disabled={busy} disabledReason="Checking the code" onComplete={() => { setBusy(true); return new Promise((resolve) => { window.refuse = () => { setBusy(false); resolve(false) } }) }} />
    </>
  )
}
const Options = () => {
  const [all, setAll] = useState(true)
  Object.assign(window, { less: () => setAll(false) })
  return (
    <RadioGroup label="Size" defaultValue="l">
      <Radio value="s" label="Small" />
      <Radio value="m" label="Medium" />
      {all ? <Radio value="l" label="Large" /> : null}
    </RadioGroup>
  )
}
const cells = { form: <Form />, code: <Code />, options: <Options /> }
`,
  )
}, 60_000)

afterAll(() => client?.browser.close())

const sent = (page: Page) => page.evaluate(() => [...new FormData(document.querySelector('form') as HTMLFormElement).entries()].map((entry) => entry.join('=')).join('&'))
const checked = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#form [aria-checked]')].filter((e) => e.getAttribute('aria-checked') === 'true').map((e) => (e.closest('label') ?? e).textContent?.slice(0, 6)),
  )
const FIRST = 'copy=on&size=m&period=30d&code='

describe('The choices and the Code entry in a form', () => {
  it('checkbox/reset, switch/reset, radio-group/reset, segmented-control/reset, and code-entry/reset: the first state comes back', async () => {
    const page = await client.open()
    const start = await checked(page)
    expect(await sent(page)).toBe(FIRST)
    // Two times: the second change starts from the state after a reset.
    for (let i = 0; i < 2; i += 1) {
      for (const text of ['Copy', 'Alerts', 'Large', 'Blue']) await page.locator('#form').getByText(text, { exact: true }).click()
      await page.locator('#form').getByRole('radio', { name: '1y' }).click()
      await page.locator('#form').getByRole('textbox', { name: 'Digit 3 of 6' }).click()
      await page.keyboard.type('3456')
      expect(await sent(page)).toBe('alerts=on&size=l&color=blue&period=1y&code=123456')
      await page.getByRole('button', { name: 'Reset' }).click()
      // The browser resets the native controls first. Then each field resets: thus the test waits for the screen.
      await expect.poll(() => checked(page)).toEqual(start)
      const digits = () => page.locator('#form [data-part="box"]').evaluateAll((all) => all.map((e) => (e as HTMLInputElement).value).join(''))
      await expect.poll(digits).toBe('12')
      expect(await sent(page)).toBe(FIRST)
    }
    await page.close()
  })

  it('radio-group/reset and segmented-control/reset: Tab goes to the selected option after a reset', async () => {
    const page = await client.open()
    await page.locator('#form').getByText('Large').click()
    await page.locator('#form').getByRole('radio', { name: '1y' }).click()
    await page.getByRole('button', { name: 'Reset' }).click()
    const stops = () =>
      page.locator('#form [role="radio"][tabindex="0"]').evaluateAll((all) => all.map((e) => (e.closest('label') ?? e.firstElementChild?.firstElementChild)?.textContent))
    await expect.poll(stops).toEqual(['Medium', 'Red', '30d'])
    await page.close()
  })

  it('checkbox/necessary, radio-group/necessary, and code-entry/necessary: the browser does not stop the form', async () => {
    const page = await client.open()
    await page.locator('#form').getByText('Copy', { exact: true }).click()
    await page.getByRole('button', { name: 'Send' }).click()
    expect(await page.locator('body').getAttribute('data-sent')).toBe('yes')
    await page.close()
  })

  it('code-entry/disabled-focus: the last box keeps the focus while the app examines the code', async () => {
    const page = await client.open()
    const position = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    await page.locator('#code').getByRole('textbox', { name: 'Digit 1 of 6' }).click()
    await page.keyboard.type('123456')
    await page.waitForSelector('#code [data-disabled]')
    expect(await position()).toBe('Digit 6 of 6')
    await page.keyboard.type('7')
    expect(await page.locator('#code [data-part="box"]').last().inputValue()).toBe('6')
    await page.evaluate(() => (window as unknown as { refuse: () => void }).refuse())
    await page.waitForSelector('#code [data-disabled]', { state: 'detached' })
    expect(await position()).toBe('Digit 6 of 6')
    await page.keyboard.type('7')
    expect(await page.locator('#code [data-part="box"]').last().inputValue()).toBe('7')
    await page.close()
  })

  it('radio-group/focus-stays: the nearest option gets the focus when the option with the focus goes away', async () => {
    const page = await client.open()
    await page.locator('#options').getByRole('radio', { name: 'Large' }).focus()
    await page.evaluate(() => (window as unknown as { less: () => void }).less())
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest('label')?.textContent)).toBe('Medium')
    await page.close()
  })
})
