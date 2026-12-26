// @vitest-environment node
// The browser test of the Address field: the real CSS in a real Chrome. Each test name starts with the id of a clause of the
// contract.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { contrast } from './contrast'
import { box, style } from './harness'

let client: Client

const at = (left: number, top: number, width: number, attrs = 'data-density="pointer"') => `${attrs} style="position:absolute;width:${width}px;left:${left}px;top:${top}px"`

beforeAll(async () => {
  client = await openClient(
    {
      wide: at(20, 20, 640),
      narrow: at(700, 20, 340),
      touch: at(20, 900, 640, 'data-density="touch"'),
      rtl: at(20, 1900, 640, 'data-density="pointer" dir="rtl"'),
      light: at(700, 1900, 560, 'data-density="pointer" data-theme="light" class="bg-mono-bg"'),
      dark: at(20, 2900, 560, 'data-density="pointer" data-theme="dark" class="bg-mono-bg"'),
      shadow: at(700, 2900, 560),
      japan: at(20, 3900, 560, 'data-density="pointer" lang="en"'),
      egypt: at(700, 3900, 560, 'data-density="pointer" lang="en"'),
    },
    `
import { useEffect, useRef, useState } from 'react'
import { AddressField, addressFieldLines } from '@monorithm/react/components/address-field'
const formats = [{
  country: 'US',
  parts: [
    { part: 'name', label: 'Full name', width: 'half' }, { part: 'phone', label: 'Phone number', width: 'half' },
    { part: 'line1', label: 'Street address' },
    { part: 'city', label: 'City', width: 'third', suggestions: ['North', 'South'] }, { part: 'region', label: 'State', width: 'third' }, { part: 'postalCode', label: 'ZIP code', width: 'third', fill: () => new Promise((resolve) => { window.answer = resolve; window.searches = (window.searches ?? 0) + 1 }) },
  ],
  lines: ['{name}'],
}]
const one = () => <form onSubmit={(event) => { event.preventDefault(); window.sent = (window.sent ?? 0) + 1 }}><AddressField label="Address" formats={formats} locale="en-US" location={{ label: 'Location', pin: true, areas: [{ value: 'a', label: 'Harbor' }, { value: 'b', label: 'Old town' }] }} /><button type="submit" className="send">Continue</button></form>
/** An app in a shadow root. It examines the city at each key. */
function App() {
  const [address, setAddress] = useState({ country: 'US', values: {} })
  const { city } = address.values
  return <AddressField label="Address" name="home" formats={formats} locale="en-US" value={address} onValueChange={setAddress} errors={{ city: city && city !== 'North' ? 'Not this city.' : undefined }} />
}
/** A format with its own language: a city, a region in a list of a length, and a part with no text. */
function own(country, lang, text, length) {
  const options = Array.from({ length }, (_, i) => i === 0 ? { value: 'a', label: text } : { value: 'v' + i, label: 'Region ' + i })
  const format = { country, lang, parts: [{ part: 'city', label: 'City', help: 'A town' }, { part: 'region', label: 'Region', options }, { part: 'line1', label: 'Street' }], lines: ['{city}', '{line1}'] }
  return <>
    <AddressField label="Address" formats={[format]} locale="en-US" defaultValue={{ country, values: { city: text, region: 'a' } }} />
    <address>{addressFieldLines(format, { city: text, line1: 'Long Street' }, 'en-US').map((line) => <p key={line.text} lang={line.lang}><bdi dir={line.dir}>{line.text}</bdi></p>)}</address>
    <p className="own" lang={lang}>{text}</p><p className="page">Text</p>
  </>
}
function Shadow() {
  const host = useRef(null)
  useEffect(() => {
    const box = host.current.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'))
    createRoot(box).render(<App />)
  }, [])
  return <div ref={host} />
}
const cells = { wide: one(), narrow: one(), touch: one(), rtl: one(), light: one(), dark: one(), shadow: <Shadow />,
  japan: own('JP', 'ja', '\\u6771\\u4eac\\u90fd', 2), egypt: own('EG', 'ar', '\\u0627\\u0644\\u0642\\u0627\\u0647\\u0631\\u0629', 20) }
`,
  )
}, 60_000)

afterAll(async () => {
  await client?.browser.close()
})

const part = (id: string, name: string) => `#${id} [data-name="${name}"]`

describe.concurrent('AddressField in Chrome', () => {
  it('address-field/layout: 560 px or less, with the short parts on one row', async () => {
    const page = await client.open()
    expect((await box(page, '#wide [data-mono="address-field"]')).width).toBe(560)
    const [name, phone, line] = [await box(page, part('wide', 'name')), await box(page, part('wide', 'phone')), await box(page, part('wide', 'line1'))]
    expect(phone.y).toBe(name.y)
    expect(phone.x).toBeGreaterThan(name.x + name.width)
    expect(Math.abs(name.width - phone.width)).toBeLessThanOrEqual(1)
    expect(line.width).toBe(560)
    const [city, region, zip] = [await box(page, part('wide', 'city')), await box(page, part('wide', 'region')), await box(page, part('wide', 'postalCode'))]
    expect([region.y, zip.y]).toEqual([city.y, city.y])
    expect(Math.abs(zip.x + zip.width - 580)).toBeLessThanOrEqual(1)
  })

  it('address-field/layout: with less than 480 px, each part has its own row and the full width', async () => {
    const page = await client.open()
    let bottom = 0
    for (const name of ['name', 'phone', 'line1', 'city', 'region', 'postalCode']) {
      const cell = await box(page, part('narrow', name))
      expect(cell.width).toBe(340)
      expect(cell.y).toBeGreaterThanOrEqual(bottom)
      bottom = cell.y + cell.height
    }
  })

  it('address-field/density: the suggestions have a target of 24 px for pointer and 44 px for touch, with no overlap', async () => {
    const page = await client.open()
    for (const [id, target, height] of [['wide', 24, 28], ['touch', 44, 35]] as const) {
      const button = `#${id} [data-part="suggestions"] button`
      expect(Math.round((await box(page, button)).height)).toBe(height)
      expect(Number.parseFloat(await style(page, button, 'height', '::after'))).toBeGreaterThanOrEqual(target)
      expect((await box(page, `#${id} [data-part="suggestions"]`)).height).toBeGreaterThanOrEqual(target)
    }
  })

  it('address-field/direction: in a right-to-left layout, each row starts at the right', async () => {
    const page = await client.open()
    const [form, name, phone] = [await box(page, '#rtl [data-mono="address-field"]'), await box(page, part('rtl', 'name')), await box(page, part('rtl', 'phone'))]
    expect(Math.abs(name.x + name.width - (form.x + form.width))).toBeLessThanOrEqual(1)
    expect(phone.x).toBeLessThan(name.x)
  })

  it('address-field/summary: the alert shows, and the focus goes to the first part with an error', async () => {
    const page = await client.open()
    await page.click('#light .send')
    await page.waitForSelector('#light [role="alert"]')
    expect(await page.evaluate(() => document.activeElement?.closest('[data-name]')?.getAttribute('data-name'))).toBe('name')
    expect((await box(page, '#light [data-part="summary"]')).width).toBe(560)
  })

  it('address-field/fill, address-field/focus-stays: the answer comes while the user types in one of its parts', async () => {
    const page = await client.open()
    const input = (name: string) => page.locator(`${part('light', name)} input`)
    await input('postalCode').fill('12345')
    await input('region').focus()
    await page.keyboard.type('Nor')
    await page.evaluate(() => (window as unknown as { answer: (values: object) => void }).answer({ region: 'South', city: 'Springfield' }))
    await page.waitForFunction((city) => document.querySelector<HTMLInputElement>(city)?.value === 'Springfield', `${part('light', 'city')} input`)
    await page.keyboard.type('th')
    expect(await input('region').inputValue()).toBe('North')
  })

  it('address-field/fill: an answer that comes during a press does not move the button, and the press sends the form', async () => {
    const page = await client.open()
    const type = (name: string, text: string) => page.fill(`${part('light', name)} ${name === 'phone' ? '[data-part="input"]' : 'input'}`, text)
    for (const [name, text] of [['name', 'Kim Ray'], ['phone', '2015550123'], ['line1', '1 Long Street']] as const) await type(name, text)
    const button = page.locator('#light .send')
    await button.click()
    await page.waitForSelector('#light [data-part="summary"]')
    await type('postalCode', '12345')
    await button.scrollIntoViewIfNeeded()
    const place = async () => (await button.boundingBox()) as { x: number; y: number; width: number; height: number }
    const { x, y, width, height } = await place()
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.evaluate(() => (window as unknown as { answer: (values: object) => void }).answer({ region: 'South', city: 'Springfield' }))
    await page.waitForTimeout(50)
    expect((await place()).y).toBe(y)
    await page.mouse.up()
    await page.waitForFunction(() => (window as unknown as { sent?: number }).sent === 1)
    expect(await page.inputValue(`${part('light', 'city')} input`)).toBe('Springfield')
  })

  it('address-field/focus-stays, address-field/reset: a suggestion and a reset keep the focus in the part', async () => {
    const page = await client.open()
    const focused = () => page.evaluate(() => [document.activeElement?.tagName, document.activeElement?.closest('[data-name]')?.getAttribute('data-name')])
    await page.focus(`${part('light', 'city')} input`)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    expect(await page.inputValue(`${part('light', 'city')} input`)).toBe('North')
    expect(await focused()).toEqual(['BUTTON', 'city'])
    const phone = `${part('light', 'phone')} [data-part="input"]`
    await page.focus(phone)
    await page.keyboard.type('20 12')
    await page.evaluate(() => document.querySelector<HTMLFormElement>('#light form')?.reset())
    await page.waitForFunction((input) => document.querySelector<HTMLInputElement>(input)?.value === '', phone)
    await page.waitForFunction((field) => document.querySelector<HTMLInputElement>(field)?.value === '', `${part('light', 'city')} input`, { timeout: 5000 })
    expect(await focused()).toEqual(['INPUT', 'phone'])
  })

  it('address-field/error-timing: a press gets its click, and then the error of the part above shows', async () => {
    const page = await client.open()
    await page.focus(`${part('light', 'line1')} input`)
    const pin = page.locator('#light [data-part="location"] [role="radio"]', { hasText: 'Map pin' })
    await pin.scrollIntoViewIfNeeded()
    const place = async () => (await pin.boundingBox()) as { x: number; y: number; width: number; height: number }
    const distance = async () => (await place()).y - (await box(page, part('light', 'line1'))).y
    const [{ x, y, width, height }, before] = [await place(), await distance()]
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.waitForTimeout(100)
    expect(await page.locator(`${part('light', 'line1')} [data-part="error"]`).count()).toBe(0)
    await page.mouse.up()
    await page.waitForSelector(`${part('light', 'line1')} [data-part="error"]`)
    expect(await pin.getAttribute('aria-checked')).toBe('true')
    // The error moves the control more than half of its height. Thus a press with no wait loses its click.
    expect((await distance()) - before).toBeGreaterThan(height / 2)
  })

  it('address-field/error-timing, address-field/fill: in a shadow root, the error of the app waits for the blur, and a text with no change starts no search', async ({ expect }) => {
    const page = await client.open()
    const errors = () => page.locator(`${part('shadow', 'city')} [data-part="error"]`).allTextContents()
    const go = (name: string) => page.locator(`#shadow [name="home.${name}"]`).click()
    // The user corrects the error of the empty city.
    await go('city')
    await go('postalCode')
    await expect.poll(errors).toEqual(['Type a value.'])
    await go('city')
    await page.keyboard.type('Nor')
    await page.waitForTimeout(50)
    expect(await errors()).toEqual([])
    await go('postalCode')
    await expect.poll(errors).toEqual(['Not this city.'])
    const searches = () => page.evaluate(() => (window as unknown as { searches?: number }).searches)
    await page.keyboard.type('12345')
    await go('line1')
    await expect.poll(searches).toBe(1)
    await page.evaluate(() => (window as unknown as { answer: (values: object) => void }).answer({}))
    await go('postalCode')
    await page.keyboard.press('End')
    await page.keyboard.type('6')
    await page.keyboard.press('Backspace')
    await go('line1')
    await page.waitForTimeout(100)
    expect(await searches()).toBe(1)
  })

  it('address-field/role: the texts have a contrast of 4.5 to 1 in the two themes', async () => {
    const page = await client.open()
    for (const id of ['light', 'dark']) {
      await page.click(`#${id} [data-part="location"] >> text=Map pin`)
      await page.click(`#${id} .send`)
      for (const selector of [`${part(id, 'city')} [data-part="suggestions"] button`, `${part(id, 'city')} [data-part="error"]`, `#${id} [data-part="location-status"]`]) {
        expect(await contrast(page, selector)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('address-field/density: a suggestion has the focus ring of the language', async () => {
    const page = await client.open()
    await page.focus(`${part('light', 'city')} input`)
    await page.keyboard.press('Tab')
    const button = '#light [data-part="suggestions"] button'
    expect(await style(page, button, 'outline-style')).toBe('solid')
    expect(await style(page, button, 'outline-width')).toBe('2px')
  })

  it('address-field/language: a value and a line have the font and the direction of their language, and the other texts have the font of the page', async () => {
    const page = await client.open()
    for (const [id, direction] of [['japan', 'ltr'], ['egypt', 'rtl']] as const) {
      const [own, text] = [await style(page, `#${id} .own`, 'font-family'), await style(page, `#${id} .page`, 'font-family')]
      const input = `${part(id, 'city')} input`
      expect([await style(page, input, 'font-family'), await style(page, input, 'direction')]).toEqual([own, direction])
      expect(await style(page, `${part(id, 'line1')} input`, 'direction')).toBe('ltr')
      for (const other of [`${part(id, 'city')} label`, `${part(id, 'city')} [data-part="help"]`, `${part(id, 'line1')} input`, `#${id} address p:nth-child(2)`]) {
        expect([other, await style(page, other, 'font-family')]).toEqual([other, text])
      }
      const line = `#${id} address p:first-child`
      expect([await style(page, line, 'font-family'), await style(page, `${line} bdi`, 'direction')]).toEqual([own, direction])
      // The block of the line keeps the direction of the page: each line starts at the same side.
      expect((await box(page, `${line} bdi`)).x).toBe((await box(page, `#${id} address p:nth-child(2) bdi`)).x)
    }
    // A short list is a select, and a long list is a combobox. The name starts at the start side of the field.
    expect(await style(page, `${part('japan', 'region')} [data-part="value"]`, 'font-family')).toBe(await style(page, '#japan .own', 'font-family'))
    const region = `${part('egypt', 'region')} input`
    expect([await style(page, region, 'font-family'), await style(page, region, 'direction'), await style(page, region, 'text-align')]).toEqual([await style(page, '#egypt .own', 'font-family'), 'rtl', 'left'])
  })

  it('address-field/permission: the page and the map pin ask for no permission', async () => {
    const page = await client.open()
    await page.evaluate(() => {
      Object.assign(window, { asked: 0 })
      navigator.geolocation.getCurrentPosition = () => {
        ;(window as unknown as { asked: number }).asked += 1
      }
    })
    const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked)
    await page.click('#wide [data-part="location"] >> text=Map pin')
    await page.waitForSelector('#wide [data-part="location-status"]')
    expect(await asked()).toBe(0)
    await page.click('#wide [data-part="location"] >> text=Use the current location')
    expect(await asked()).toBe(1)
  })
})
