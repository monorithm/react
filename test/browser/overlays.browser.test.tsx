// @vitest-environment node
// The live browser test of the overlays with each other: a Select and a Menu in a Bottom sheet and in a Dialog, the layer of
// their lists, the focus, and the reset of a form. jsdom has no layers, no real press, and no change of the window. Each
// test name starts with the id of a clause of the contract of the component.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'

let client: Client

beforeAll(async () => {
  client = await openClient(
    { field: 'data-density="pointer"', sheet: 'data-density="pointer"', dialog: 'data-density="pointer"', rows: 'data-density="pointer"' },
    `
import { useState } from 'react'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet/bottom-sheet'
import { Dialog } from '@monorithm/react/components/dialog/dialog'
import { Menu } from '@monorithm/react/components/menu/menu'
import { Select } from '@monorithm/react/components/select/select'
import { Tooltip } from '@monorithm/react/components/tooltip/tooltip'

window.log = []
const log = (text) => window.log.push(text)
const sizes = ['Small', 'Medium', 'Large', 'Extra large'].map((label) => ({ value: label.toLowerCase(), label }))
const actions = [{ label: 'Edit', onSelect: () => log('edit') }, { label: 'Duplicate' }, { label: 'Share' }, { label: 'Archive' }]

function Rows() {
  const [open, setOpen] = useState(false)
  const [there, setThere] = useState(true)
  return (
    <div>
      {there ? <button onClick={() => setOpen(true)}>Open row</button> : null}
      <button>Next row</button>
      <BottomSheet title="Row" layout="bottom" open={open} onOpenChange={setOpen}>
        <button onClick={() => { setThere(false); setOpen(false) }}>Remove row</button>
      </BottomSheet>
      <Menu label="Row actions" container="menu" items={actions} destructive={{ label: 'Delete', onSelect: () => log('delete') }} />
    </div>
  )
}

function Confirm() {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <Tooltip label="More actions">
        <Menu label="File actions" container="menu" items={actions} destructive={{ label: 'Delete file', onSelect: () => setOpen(true) }} />
      </Tooltip>
      <button>After the menu</button>
      <Dialog open={open} onOpenChange={setOpen} title="Delete this file?" confirmLabel="Delete" cancelLabel="Keep file"
        description={<Select label="Reason" options={sizes} native={false} />} />
    </div>
  )
}

const cells = {
  field: (
    <form>
      <Select label="Size" name="size" native={false} required options={sizes} defaultValue="medium" onFocus={() => log('focus')} onBlur={() => log('blur')} />
      <Select label="System size" name="system" native required options={sizes} defaultValue="medium" />
      <button type="reset">Reset</button>
    </form>
  ),
  sheet: (
    <BottomSheet title="Options" layout="auto" trigger={<button>Show options</button>}>
      <button onClick={() => log('clear')}>Clear all</button>
      <Select label="Sheet size" options={sizes} native={false} />
      <Menu label="Sheet actions" container="menu" items={actions} />
      <div style={{ height: 900 }} />
    </BottomSheet>
  ),
  dialog: <Confirm />,
  rows: <Rows />,
}
`,
  )
}, 90_000)

afterAll(() => client?.browser.close())

const PHONE = { width: 390, height: 800 }
const SHEET = '[data-mono="bottom-sheet"]'
const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent)
const log = (page: Page) => page.evaluate(() => (window as unknown as { log: string[] }).log)
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** True when the element is the first one at its center: no other layer is above it. */
const onTop = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
  })
const layerOf = (page: Page, selector: string) => page.locator(selector).evaluate((element) => getComputedStyle(element.closest('[data-mono]') as Element).zIndex)
/** Waits for the end of the entrance or of the exit of each overlay. */
const settled = (page: Page) => page.waitForTimeout(450)

async function openSheet(page: Page) {
  await button(page, 'Show options').click()
  await page.locator(SHEET).waitFor()
  await settled(page)
}

describe('The overlays in Chrome', () => {
  it('select/layer and bottom-sheet/overlay: the list of a select in a sheet is above the sheet; Escape closes only the list', async () => {
    const page = await client.open(PHONE)
    await openSheet(page)
    await page.getByRole('combobox', { name: 'Sheet size' }).click()
    await settled(page)
    expect(await onTop(page, '[role="option"]')).toBe(true)
    expect(await layerOf(page, '[data-part="list"]')).toBe(await page.locator(SHEET).evaluate((element) => getComputedStyle(element).zIndex))
    await page.keyboard.press('Escape')
    await settled(page)
    expect(await page.getByRole('listbox').count()).toBe(0)
    expect(await page.locator(SHEET).count()).toBe(1)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('combobox')
    await page.getByRole('combobox', { name: 'Sheet size' }).click()
    await page.getByRole('option', { name: 'Large', exact: true }).click()
    await settled(page)
    expect(await page.getByRole('combobox', { name: 'Sheet size' }).textContent()).toBe('Large')
    await page.close()
  })

  it('menu/layer: the menu in a sheet is above the sheet, and a press on its item starts the action', async () => {
    const page = await client.open(PHONE)
    await openSheet(page)
    await button(page, 'Sheet actions').click()
    await settled(page)
    expect(await onTop(page, '[role="menuitem"]')).toBe(true)
    await page.getByRole('menuitem', { name: 'Edit' }).click()
    await settled(page)
    expect(await log(page)).toEqual(['edit'])
    expect(await page.locator(SHEET).count()).toBe(1)
    expect(await focused(page)).toBe('Sheet actions')
    await page.close()
  })

  it('select/pointer and menu/pointer: in a sheet, a press out of the list closes only the list, and starts no action of the sheet', async () => {
    const page = await client.open(PHONE)
    await openSheet(page)
    const clear = await button(page, 'Clear all').boundingBox()
    if (!clear) throw new Error('No button')
    const places = {
      'a button of the sheet': { x: clear.x + 5, y: clear.y + 5 },
      'the page above the sheet': { x: 200, y: 30 },
    }
    for (const [place, at] of Object.entries(places)) {
      for (const trigger of [page.getByRole('combobox', { name: 'Sheet size' }), button(page, 'Sheet actions')]) {
        await trigger.click()
        await settled(page)
        expect(await trigger.getAttribute('aria-expanded')).toBe('true')
        await page.mouse.click(at.x, at.y)
        await settled(page)
        expect([place, await trigger.getAttribute('aria-expanded'), await log(page), await page.locator(SHEET).count()]).toEqual([place, 'false', [], 1])
      }
    }
    // The area goes away with the list: the next press operates.
    await button(page, 'Clear all').click()
    expect(await log(page)).toEqual(['clear'])
    await page.close()
  })

  it('bottom-sheet/overlay: a drag and a scroll on the menu do not move the sheet', async () => {
    const page = await client.open(PHONE)
    await openSheet(page)
    await button(page, 'Sheet actions').click()
    await settled(page)
    const top = () => page.locator(SHEET).evaluate((element) => Math.round(element.getBoundingClientRect().y))
    const first = await top()
    const item = await page.getByRole('menuitem', { name: 'Share' }).boundingBox()
    if (!item) throw new Error('No item')
    await page.mouse.move(item.x + 20, item.y + 10)
    await page.mouse.wheel(0, 120)
    await settled(page)
    expect(await page.locator(SHEET).getAttribute('data-snap')).toBe('half')
    await page.mouse.down()
    await page.mouse.move(item.x + 20, item.y - 60, { steps: 6 })
    expect(await page.locator(SHEET).getAttribute('data-moving')).toBeNull()
    expect(await top()).toBe(first)
    await page.mouse.up()
    await page.close()
  })

  it('dialog/return-menu, menu/trigger-tooltip, and select/layer: a menu with a tooltip opens a dialog; the list in it is above it', async () => {
    const page = await client.open()
    await button(page, 'File actions').hover()
    await page.getByRole('tooltip').waitFor()
    await button(page, 'File actions').click()
    await page.getByRole('menuitem', { name: 'Delete file' }).click()
    await page.getByRole('alertdialog').waitFor()
    await settled(page)
    expect(await focused(page)).toBe('Keep file')
    await page.getByRole('combobox', { name: 'Reason' }).click()
    await settled(page)
    expect(await onTop(page, '[role="option"]')).toBe(true)
    await page.keyboard.press('Escape')
    await settled(page)
    expect(await page.getByRole('alertdialog').count()).toBe(1)
    await page.keyboard.press('Escape')
    await settled(page)
    expect(await page.getByRole('alertdialog').count()).toBe(0)
    expect(await focused(page)).toBe('File actions')
    await page.close()
  })

  it('bottom-sheet/lost-origin: when the row of the opener goes away, the focus goes to the next item', async () => {
    const page = await client.open(PHONE)
    await button(page, 'Open row').click()
    await settled(page)
    await button(page, 'Remove row').click()
    await settled(page)
    expect(await focused(page)).toBe('Next row')
    await page.close()
  })

  it('select/layer and menu/layer: an open list stays above a side sheet that becomes a modal sheet in a narrow window', async () => {
    for (const [name, role, item] of [['Sheet size', 'combobox', '[role="option"]'], ['Sheet actions', 'button', '[role="menuitem"]']] as const) {
      const page = await client.open({ width: 1200, height: 800 })
      await openSheet(page)
      await page.getByRole(role, { name }).click()
      await settled(page)
      expect([name, await onTop(page, item)]).toEqual([name, true])
      await page.setViewportSize({ width: 600, height: 800 })
      await page.locator(`${SHEET}[data-layout="bottom"]`).waitFor()
      await settled(page)
      expect([name, 'narrow', await onTop(page, item)]).toEqual([name, 'narrow', true])
      await page.close()
    }
  })

  it('bottom-sheet/layout-focus: a wider window changes the sheet to a side sheet; the focus of the handle goes to the title', async () => {
    const page = await client.open(PHONE)
    await openSheet(page)
    await button(page, 'Resize the sheet').focus()
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.locator(`${SHEET}[data-layout="side"]`).waitFor()
    await expect.poll(() => focused(page)).toBe('Options')
    await page.setViewportSize(PHONE)
    await page.locator(`${SHEET}[data-layout="bottom"]`).waitFor()
    expect(await focused(page)).toBe('Options')
    await page.keyboard.press('Escape')
    await settled(page)
    expect(await focused(page)).toBe('Show options')
    await page.close()
  })

  it('select/reset and select/required: a press on Reset brings the first selection back; the browser does no check', async () => {
    const page = await client.open()
    await page.getByRole('combobox', { name: 'Size', exact: true }).click()
    await page.getByRole('listbox').getByRole('option', { name: 'Small' }).click()
    await page.getByLabel('System size').selectOption('large')
    const data = () => page.evaluate(() => [...new FormData(document.forms[0] as HTMLFormElement).values()])
    await expect.poll(data).toEqual(['small', 'large'])
    await button(page, 'Reset').click()
    await expect.poll(data).toEqual(['medium', 'medium'])
    expect(await page.getByRole('combobox', { name: 'Size', exact: true }).textContent()).toBe('Medium')
    expect(await page.getByLabel('System size').inputValue()).toBe('medium')
    expect(await page.evaluate(() => document.querySelector('form [required]'))).toBeNull()
    await page.close()
  })

  it('select/field-focus: a press out of the open list keeps the focus on the trigger, and tells nothing; Tab goes out one time', async () => {
    const page = await client.open()
    const trigger = page.getByRole('combobox', { name: 'Size', exact: true })
    await trigger.click()
    await settled(page)
    await page.mouse.click(900, 600)
    await settled(page)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('combobox')
    expect(await log(page)).toEqual(['focus'])
    await trigger.click()
    await settled(page)
    await page.keyboard.press('Tab')
    await settled(page)
    expect(await log(page)).toEqual(['focus', 'blur'])
    await page.close()
  })
})
