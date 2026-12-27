// @vitest-environment node
// The contrast of each text while the user holds its control down, or holds the pointer above it, in a real Chrome. A pressed link has an
// opacity, and a pressed fill is darker. Thus a text with a sufficient contrast at rest can have a low contrast during the press. Each
// test name starts with the id of a clause of a contract.
import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { lowTexts } from './contrast'

let client: Client
beforeAll(async () => {
  // The CSS has only the classes of the components.
  const look = 'data-density="pointer" style="padding:16px;background:var(--mono-color-role-bg)"'
  client = await openClient(
    { light: `data-theme="light" ${look}`, dark: `data-theme="dark" ${look}` },
    `
import { useState } from 'react'
import { Alert } from '@monorithm/react/components/alert'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { Button } from '@monorithm/react/components/button'
import { DataTable } from '@monorithm/react/components/data-table'
import { DeadlineNotice } from '@monorithm/react/components/deadline-notice'
import { Form } from '@monorithm/react/components/form'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { List, ListRow } from '@monorithm/react/components/list-row'
import { Popover } from '@monorithm/react/components/popover'
import { Prose } from '@monorithm/react/components/prose'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { RichTextEditor } from '@monorithm/react/components/rich-text-editor'
import { TextField } from '@monorithm/react/components/text-field'
import { TextLink } from '@monorithm/react/components/text'

const link = <TextLink href="#terms">Read the terms</TextLink>
const rows = ['INV-1', 'INV-2', 'INV-3'].map((id) => ({ id }))
const columns = [
  { id: 'number', header: 'Invoice', type: 'text', value: (row) => row.id },
  { id: 'terms', header: 'Terms', type: 'custom', cell: () => <span style={{ position: 'relative', zIndex: 1 }}>{link}</span> },
  { id: 'end', header: 'End', type: 'custom', cell: () => <span style={{ position: 'relative', zIndex: 1 }}><Button size="sm" variant="destructive">End</Button></span> },
]
function Table() {
  const [selected, select] = useState(['INV-1'])
  return (
    <DataTable label="Invoices" rows={rows} rowId={(row) => row.id} columns={columns} locale="en-GB" empty={{ title: 'No invoices yet' }} selected={selected}
      onSelectedChange={select} bulkActions={[{ label: 'Delete', destructive: true, onSelect() {} }]} />
  )
}
const required = (data) => Object.fromEntries(['name', 'city', 'street'].map((name) => [name, data.get(name) ? undefined : 'Give a value to continue.']))
const parts = {
  destructive: <Button variant="destructive">Delete</Button>,
  link: <Button variant="link">Show all</Button>,
  text: <p>{link}</p>,
  alone: <TextLink standalone href="#all">View all</TextLink>,
  bar: <TextLink standalone color="secondary" href="#help">Help</TextLink>,
  image: <p style={{ background: '#202020' }}><TextLink className="text-mono-media-fg" href="#license">The license of the image</TextLink></p>,
  onDark: <p style={{ background: '#202020' }}><TextLink data-theme="dark" href="#image-1">The license</TextLink></p>,
  onLight: <p style={{ background: '#ffffff' }}><TextLink standalone color="secondary" data-theme="light" href="#image-2">The license</TextLink></p>,
  ...Object.fromEntries(['info', 'success', 'warning', 'danger'].map((tone) => [tone, <Alert tone={tone} title="The title" text={link} />])),
  prose: <Prose><p><TextLink href="#code">Run <code>yarn emit</code></TextLink></p></Prose>,
  deadline: <DeadlineNotice deadline="2026-12-28T12:00:00Z" now={Date.parse('2026-12-27T12:00:00Z')} title={(date) => 'Send it before ' + date} reference={link} locale="en-GB" />,
  card: <RadioGroup label="Plan" variant="cards" defaultValue="month"><Radio value="month" label="Each month" description={link} /><Radio value="year" label="Each year" /></RadioGroup>,
  form: (
    <Form validate={required} onSubmit={() => undefined} submitLabel="Save">
      {(errors) => ['name', 'city', 'street'].map((name) => <TextField key={name} label={name} name={name} error={errors[name]} />)}
    </Form>
  ),
  breadcrumb: <Breadcrumb items={[{ label: 'Sales', href: '#sales' }, { label: 'Orders', onClick() {} }, { label: 'Order 1047' }]} />,
  person: <List label="People"><ListRow title={<IdentityLine name="Alex Kim" handle="@alexkim" />} text="Two orders" href="#person" /></List>,
  popover: <Popover trigger={<Button variant="destructive">Remove</Button>} title="Remove the list"><Button>Cancel</Button></Popover>,
  icon: <Popover trigger={<IconButton variant="destructive" label="Remove the photo" icon={<svg viewBox="0 0 8 8"><path d="M0 0h8v8z" fill="currentColor" /></svg>} />} title="Remove the photo"><Button>Cancel</Button></Popover>,
  editor: <RichTextEditor label="Description" defaultValue="one" />,
  table: <Table />,
}
const all = Object.entries(parts).map(([id, part]) => <div key={id} data-case={id} style={{ marginBottom: 16 }}>{part}</div>)
const cells = { light: all, dark: all }
`,
    // A phone gives a page with no viewport tag a width of 980 px.
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
  )
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

const GOOD = { texts: expect.any(Number), low: [] }
/** A phone has no hover, thus its press shows only the pressed look. In this width, the table has the list layout. */
const phone = { width: 390, height: 800, isMobile: true, hasTouch: true }
type Case = (id: string) => Locator
/** Runs the same steps in the two themes, with a mouse and on a phone. */
async function inEach(steps: (part: Case, page: Page, name: string) => Promise<void>, devices: Parameters<Client['open']>[0][] = [{}, phone]) {
  for (const device of devices) {
    for (const theme of ['light', 'dark']) {
      const page = await client.open({ ...device, only: [theme] })
      page.setDefaultTimeout(5_000)
      await steps((id) => page.locator(`#${theme} [data-case="${id}"]`), page, `${theme} ${device === phone ? 'phone' : 'mouse'}`)
      await page.close()
    }
  }
}
/** The texts of a control at rest, with the pointer above it, and while the user holds it down. */
async function check(page: Page, control: Locator, name: string) {
  await control.scrollIntoViewIfNeeded()
  await page.mouse.move(0, 0)
  expect(await lowTexts(control), `${name}: at rest`).toEqual(GOOD)
  await control.hover()
  expect(await lowTexts(control), `${name}: hover`).toEqual(GOOD)
  await page.mouse.down()
  expect(await control.evaluate((el) => el.matches(':active')), name).toBe(true)
  const pressed = await lowTexts(control)
  expect(pressed, `${name}: pressed`).toEqual(GOOD)
  expect(pressed.texts, name).toBeGreaterThan(0)
  await page.mouse.up()
}

describe('The contrast during a press, in Chrome', () => {
  it('button/variant: the labels of the destructive button and of the link button have a contrast of 4.5 to 1 or more in each state', async () => {
    await inEach(async (part, page, name) => {
      for (const id of ['destructive', 'link']) await check(page, part(id).getByRole('button'), `${name} ${id}`)
    })
  })

  it('text/link-sign: a pressed link has a contrast of 4.5 to 1 or more on the page, on a fill with a tint, on a selected card, and with code', async () => {
    await inEach(async (part, page, name) => {
      for (const id of ['text', 'alone', 'bar', 'info', 'success', 'warning', 'danger', 'prose', 'deadline', 'card'])
        await check(page, part(id).getByRole('link'), `${name} ${id}`)
      // A link can have its own theme, for example on an image.
      const strong = { onDark: 'rgb(245, 245, 245)', onLight: 'rgb(10, 10, 10)' }
      for (const [id, color] of Object.entries(strong)) {
        const own = part(id).getByRole('link')
        await check(page, own, `${name} ${id}`)
        await page.mouse.down()
        expect(await own.evaluate((el) => getComputedStyle(el).color), `${name} ${id}`).toBe(color)
        await page.mouse.up()
      }
    })
  })

  it('text/link-sign: a link with a color class of the app keeps this color during the press', async () => {
    await inEach(async (part, page, name) => {
      const color = () => part('image').getByRole('link').evaluate((el) => getComputedStyle(el).color)
      const before = await color()
      await check(page, part('image').getByRole('link'), `${name} image`)
      await page.mouse.down()
      expect(await color(), name).toBe(before)
      await page.mouse.up()
    })
  })

  it('form/summary-look: the line of an error in the summary has a contrast of 4.5 to 1 or more while the user presses it', async () => {
    await inEach(async (part, page, name) => {
      await part('form').getByRole('button', { name: 'Save' }).click()
      await check(page, part('form').locator('[data-part="error-button"]').first(), name)
    })
  })

  it('breadcrumb/hover: a level has a contrast of 4.5 to 1 or more, also when a finger presses it with no hover', async () => {
    await inEach(async (part, page, name) => {
      await check(page, part('breadcrumb').getByRole('link', { name: 'Sales' }), name)
      await check(page, part('breadcrumb').getByRole('button', { name: 'Orders' }), name)
    })
  })

  it('list-row/fill: the handle of a person in a row has a contrast of 4.5 to 1 or more on each fill', async () => {
    await inEach(async (part, page, name) => {
      await check(page, part('person').getByRole('link'), name)
    })
  })

  it('popover/trigger-look: while the popover is open, the label of a destructive trigger has a contrast of 4.5 to 1 or more', async () => {
    await inEach(async (part, page, name) => {
      const trigger = part('popover').locator('button').first()
      await trigger.click()
      await page.waitForSelector('[data-case="popover"] [aria-expanded="true"]')
      await page.mouse.move(0, 0)
      expect(await lowTexts(trigger), name).toEqual({ texts: 1, low: [] })
    })
  })

  it('icon-button/destructive: the icon keeps the danger text color at hover, pressed, and while its popover is open', async () => {
    await inEach(async (part, page, name) => {
      const button = part('icon').locator('button').first()
      const colors = () =>
        button.evaluate(async (el) => {
          for (const animation of el.getAnimations({ subtree: true })) await animation.finished.catch(() => {})
          const danger = document.createElement('i')
          danger.style.color = 'var(--mono-color-role-danger-text)'
          el.append(danger)
          const look = [getComputedStyle(el.querySelector('svg')!).color, getComputedStyle(danger).color]
          danger.remove()
          return look
        })
      const [icon, danger] = await colors()
      expect(icon, name).toBe(danger)
      await button.hover()
      expect(await colors(), `${name}: hover`).toEqual([danger, danger])
      await page.mouse.down()
      expect(await colors(), `${name}: pressed`).toEqual([danger, danger])
      await page.mouse.up()
      await page.waitForSelector('[data-case="icon"] [aria-expanded="true"]')
      expect(await colors(), `${name}: open`).toEqual([danger, danger])
    })
  })

  it('rich-text-editor/screen: Done and Cancel have a contrast of 4.5 to 1 or more while the user presses them', async () => {
    await inEach(
      async (part, page, name) => {
        for (const label of ['Done', 'Cancel']) {
          await part('editor').getByRole('button').first().click()
          await check(page, page.getByRole('button', { name: label, exact: true }), `${name} ${label}`)
          await page.getByRole('button', { name: label, exact: true }).waitFor({ state: 'detached' })
        }
      },
      [phone],
    )
  })

  it('data-table/bulk: Delete in the bar with the count has a contrast of 4.5 to 1 or more at rest, at hover, and pressed', async () => {
    await inEach(async (part, page, name) => {
      await check(page, part('table').locator('[data-part="bulk-bar"]').getByRole('button', { name: 'Delete' }), name)
    })
  })

  it('data-table/row: a destructive button and a link of the app in a row have a contrast of 4.5 to 1 or more, in a selected row and in a row at hover', async () => {
    await inEach(async (part, page, name) => {
      for (const id of ['INV-1', 'INV-2']) {
        const row = part('table').locator(`[data-row="${id}"]`)
        await row.hover({ position: { x: 4, y: 4 } })
        expect(await lowTexts(row), `${name} ${id}: the pointer is above the row`).toEqual(GOOD)
        for (const control of [row.getByRole('button', { name: 'End' }), row.getByRole('link')]) await check(page, control, `${name} ${id}`)
      }
    })
  })
})
