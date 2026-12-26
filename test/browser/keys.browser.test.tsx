// @vitest-environment node
// The browser test of the first key, and of the first press, in a controlled field that has an error. The browser runs the
// microtasks between two listeners of a real event, and not between two listeners of an event of a script. Thus only real keys
// and real presses show a render that comes before the handler of the field. Each test name starts with the id of a clause.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'

let client: Client

beforeAll(async () => {
  client = await openClient(
    { app: 'data-density="pointer" data-theme="light" style="width:700px"' },
    `
import { useState } from 'react'
import { Checkbox } from '@monorithm/react/components/checkbox'
import { Combobox } from '@monorithm/react/components/combobox'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { Form } from '@monorithm/react/components/form'
import { PhoneField } from '@monorithm/react/components/phone-field'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { Select } from '@monorithm/react/components/select'
import { Switch } from '@monorithm/react/components/switch'
import { TextField } from '@monorithm/react/components/text-field'
import { Tooltip } from '@monorithm/react/components/tooltip'
const names = ['text', 'own', 'box', 'native', 'city', 'cities', 'plan', 'on', 'size', 'day', 'phone', 'region']
// The check of the app: each field must have a new value.
const start: Record<string, string> = {}
const unchanged = (data: FormData) =>
  Object.fromEntries(names.map((name) => {
    const now = JSON.stringify(data.getAll(name))
    start[name] ??= now
    return [name, start[name] === now ? 'Change it.' : undefined]
  }))
/** A component of the app with two controls. */
const Picker = ({ value, onChange, ...props }: any) => (
  <div {...props}>
    <input id="find" aria-label="Find a city" />
    <select id="shops" aria-label="Shops" multiple size={3} value={value} onChange={(e) => onChange([...e.target.selectedOptions].map((option) => option.value))}><option>Accra</option><option>Kumasi</option><option>Tamale</option></select>
  </div>
)
function App() {
  const [v, set] = useState<Record<string, any>>({ shops: ['Accra'], text: 'first', own: 'first', box: false, native: false, city: 'Accra', cities: ['Accra'], plan: 'week', on: false, size: 'small', day: null, phone: '', region: null, tip: false, pick: 'a' })
  const [mode, setMode] = useState(new URLSearchParams(location.search).get('mode') ?? location.hash.slice(1))
  const put = (name: string) => (value: unknown) => set((all) => ({ ...all, [name]: value }))
  Object.assign(window, { values: v, setMode })
  return (
    <>
      <Form
        validate={(data) => (mode === 'validate' ? unchanged(data) : {})}
        onSubmit={() => Object.fromEntries(names.map((name) => [name, 'The server refused it.']))}
      >
        {(errors) => (
          <>
            <TextField label="Text" name="text" value={v.text} onValueChange={put('text')} error={errors.text} />
            <label>Own <input id="own" name="own" value={v.own} onChange={(e) => put('own')(e.target.value)} aria-invalid={errors.own ? true : undefined} /></label>
            <Checkbox label="Box" name="box" checked={v.box} onCheckedChange={put('box')} error={errors.box} />
            <label><input id="native" type="checkbox" name="native" checked={v.native} onChange={(e) => put('native')(e.target.checked)} aria-invalid={errors.native ? true : undefined} /> Native</label>
            <label>City <select id="city" name="city" value={v.city} onChange={(e) => put('city')(e.target.value)} aria-invalid={errors.city ? true : undefined}><option>Accra</option><option>Kumasi</option><option>Tamale</option></select></label>
            <label>Cities <select id="cities" name="cities" multiple size={3} value={v.cities} onChange={(e) => put('cities')([...e.target.selectedOptions].map((option) => option.value))} aria-invalid={errors.cities ? true : undefined}><option>Accra</option><option>Kumasi</option><option>Tamale</option></select></label>
            <RadioGroup label="Plan" name="plan" value={v.plan} onValueChange={put('plan')} error={errors.plan}><Radio value="week" label="Each week" /><Radio value="month" label="Each month" /></RadioGroup>
            <Switch label="On" name="on" checked={v.on} onCheckedChange={put('on')} />
            <Select native label="Size" name="size" value={v.size} onValueChange={put('size')} error={errors.size} options={[{ value: 'small', label: 'Small' }, { value: 'large', label: 'Large' }]} />
            <DatePicker label="Day" name="day" value={v.day} onValueChange={put('day')} error={errors.day} />
            <PhoneField label="Phone" name="phone" value={v.phone} onValueChange={put('phone')} error={errors.phone} />
            <Combobox label="Region" name="region" value={v.region} onValueChange={put('region')} error={errors.region} options={[{ value: 'ashanti', label: 'Ashanti' }, { value: 'volta', label: 'Volta' }]} />
          </>
        )}
      </Form>
      <Tooltip label="Select all the rows"><input id="tip" type="checkbox" aria-label="All" checked={v.tip} onChange={(e) => put('tip')(e.target.checked)} /></Tooltip>
      <Tooltip label="The other choice"><input id="pick" type="radio" name="pick" aria-label="B" checked={v.pick === 'b'} onChange={() => put('pick')('b')} /></Tooltip>
      <Tooltip label="The cities of the shops"><Picker value={v.shops} onChange={put('shops')} /></Tooltip>
    </>
  )
}
const cells = { app: <App /> }
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const value = (page: Page, name: string) => page.evaluate((n) => (window as unknown as { values: Record<string, unknown> }).values[n], name)

/** A page with an error of the server, or of the check of the app, at each field. */
async function open(mode: string): Promise<Page> {
  const page = await client.open({ width: 900, height: 900 })
  await page.evaluate((m) => (window as unknown as { setMode: (mode: string) => void }).setMode(m), mode)
  await page.locator('button[type="submit"]').click()
  await page.locator('[data-part="summary"]').waitFor()
  await page.waitForTimeout(100)
  return page
}

describe.each(['server', 'validate'])('after an error of the %s', (mode) => {
  it.each([
    ['TextField', 'text', 'input[name="text"]', 'x', 'firstx'],
    ['a text input of the app', 'own', '#own', 'x', 'firstx'],
    ['a native select of the app', 'city', '#city', 'K', 'Kumasi'],
    ['Checkbox', 'box', '[role="checkbox"]', ' ', true],
    ['a native checkbox of the app', 'native', '#native', ' ', true],
    ['Switch', 'on', '[role="switch"]', ' ', true],
    ['Select on a phone', 'size', 'select[name="size"]', 'L', 'large'],
  ])('form/correct: %s keeps the first key', async (_, name, selector, key, result) => {
    const page = await open(mode)
    await page.locator(selector).first().focus()
    if (key === 'x') await page.keyboard.press('End')
    await page.keyboard.press(key)
    await page.waitForTimeout(50)
    expect(await value(page, name)).toBe(result)
    await page.close()
  })

  it.each([
    ['DatePicker', '[data-mono="date-picker"] input[type="text"]', '3 Jan 2027'],
    ['PhoneField', '[data-mono="phone-field"] input[type="tel"]', '24'],
    ['Combobox', '[data-mono="combobox"] input', 'Vo'],
  ])('form/correct: %s keeps each key', async (_, selector, text) => {
    const page = await open(mode)
    const field = page.locator(selector).first()
    await field.click()
    await page.keyboard.type(text)
    await page.waitForTimeout(50)
    expect((await field.inputValue()).replace(/\D(?=\d)/g, ' ')).toContain(text)
    await page.close()
  })

  it.each([
    ['Checkbox', 'box', '[role="checkbox"]', true],
    ['the label of a Checkbox', 'box', 'label:has-text("Box"), [data-mono="checkbox"] >> text=Box', true],
    ['a native checkbox of the app', 'native', '#native', true],
    ['the label of a native checkbox', 'native', 'label:has(#native)', true],
    ['Radio', 'plan', '[data-mono="radio-group"] >> text=Each month', 'month'],
    ['Switch', 'on', '[role="switch"]', true],
  ])('form/correct: %s keeps the first press', async (_, name, selector, result) => {
    const page = await open(mode)
    // The focus is in the text field first: its blur is at the start of the press.
    await page.locator('input[name="text"]').focus()
    await page.locator(selector).first().click()
    await page.waitForTimeout(50)
    expect(await value(page, name)).toBe(result)
    await page.close()
  })

  // Firefox chooses the option before the text field loses the focus. In each browser, the page can change during the press.
  it.each([
    ['the press has the usual length', ''],
    ['a component writes its name again during the press', 'name'],
    ['the page gets new content during the press', 'content'],
  ])('form/correct: a native list of the app keeps the option of the first press when %s', async (_, change) => {
    const page = await open(mode)
    await page.locator('input[name="text"]').focus()
    // The three rows have the same height.
    const list = (await page.locator('#cities').boundingBox())!
    await page.mouse.move(list.x + 10, list.y + (list.height / 3) * 2.5)
    await page.mouse.down()
    await page.waitForTimeout(100)
    await page.evaluate((what) => {
      if (what === 'name') document.getElementById('own')!.setAttribute('name', 'own')
      if (what === 'content') document.querySelector('label:has(#own)')!.append(document.createElement('i'))
    }, change)
    await page.waitForTimeout(150)
    await page.mouse.up()
    await page.waitForTimeout(50)
    expect(await value(page, 'cities')).toEqual(['Tamale'])
    // The app has a new value: the error of the list goes away.
    await expect.poll(() => page.locator('#cities').getAttribute('aria-invalid')).toBeNull()
    await page.close()
  })

  it('form/correct: when the press on a native list ends out of the list, its error agrees with the value of the app', async () => {
    const page = await open(mode)
    await page.locator('input[name="text"]').focus()
    const list = (await page.locator('#cities').boundingBox())!
    await page.mouse.move(list.x + 10, list.y + (list.height / 3) * 2.5)
    await page.mouse.down()
    await page.waitForTimeout(100)
    await page.mouse.move(list.x + 400, list.y - 100)
    await page.mouse.up()
    await page.waitForTimeout(100)
    // Chrome and Safari do not tell this option to the app. Firefox does.
    const isNew = JSON.stringify(await value(page, 'cities')) === '["Tamale"]'
    const state = () => page.locator('#cities').evaluate((element) => [[...(element as HTMLSelectElement).selectedOptions].map((option) => option.value), element.getAttribute('aria-invalid')])
    if (mode === 'validate') expect(await state()).toEqual(isNew ? [['Tamale'], null] : [['Accra'], 'true'])
    await page.close()
  })

  it('form/correct: a native checkbox keeps a press that is only a click, for example from an access key or from a screen reader', async () => {
    const page = await open(mode)
    await page.evaluate(() => {
      const types: string[] = []
      for (const type of ['pointerdown', 'mousedown', 'click']) window.addEventListener(type, () => types.push(type), true)
      Object.assign(window, { types })
      document.getElementById('native')!.accessKey = 'b'
    })
    // The keys of an access key: Control and Option on a Mac, Alt on a different computer.
    const modifiers = process.platform === 'darwin' ? 3 : 1
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'b', code: 'KeyB', windowsVirtualKeyCode: 66, text: 'b', unmodifiedText: 'b', modifiers })
    // The press changes the checkbox, and its error goes away.
    await expect.poll(async () => [await value(page, 'native'), await page.getAttribute('#native', 'aria-invalid')]).toEqual([true, null])
    expect(await page.evaluate(() => (window as unknown as { types: string[] }).types)).toEqual(['click'])
    await page.close()
  })
})

it.each([['checkbox', 'tip', true], ['radio button', 'pick', 'b']])('tooltip/press: a native %s in a Tooltip keeps the press of Space while the tip shows', async (_, id, result) => {
  const page = await client.open({ width: 900, height: 900 })
  await page.locator('button[type="submit"]').focus()
  await page.keyboard.press('Tab')
  if (id === 'pick') await page.keyboard.press('Tab')
  await page.locator('[role="tooltip"]:not([data-ending-style])', { hasText: id === 'pick' ? 'The other choice' : 'Select all the rows' }).waitFor()
  await page.keyboard.press('Space')
  await page.waitForTimeout(50)
  expect(await value(page, id)).toBe(result)
  await page.close()
})

it.each([['a mouse', false], ['a finger', true]])('tooltip/press, tooltip/role: a native list in a Tooltip keeps the option of the first press with %s, and it has its description', async (_, isFinger) => {
  const page = await client.open({ width: 900, height: 900, hasTouch: isFinger })
  // The focus comes from a control out of the trigger, and then from a different control in it.
  for (const before of ['#own', '#find']) {
    await page.locator('#shops').selectOption('Accra')
    await page.locator(before).focus()
    await page.locator('#shops').scrollIntoViewIfNeeded()
    const list = (await page.locator('#shops').boundingBox())!
    const at = [list.x + 10, list.y + (list.height / 3) * 2.5] as const
    if (isFinger) await page.touchscreen.tap(...at)
    else {
      await page.mouse.move(...at)
      await page.mouse.down()
      await page.waitForTimeout(100)
      await page.mouse.up()
    }
    await page.waitForTimeout(100)
    // A tap in Chrome adds the option.
    expect([before, (await value(page, 'shops') as string[]).at(-1)]).toEqual([before, 'Tamale'])
    expect(await page.locator('div:has(> #shops)').getAttribute('aria-describedby')).toBeTruthy()
  }
  await page.close()
})
