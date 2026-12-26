// @vitest-environment node
// The announcer in a real Chrome, with the real dialog and the real sheet: a message must be in the accessibility tree while a
// modal surface is open, and directly after it closes. The rules of the queue are in src/contexts/announcer-context.test.tsx.
//
// Chrome keeps a live region of the page in its tree while a surface with aria-modal is open, and Safari does not. Thus the tests of
// the messages of the components look at the place of the text: one live region has it, and this region is in the surface.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'
import { box } from './harness'

let client: Client

beforeAll(async () => {
  client = await openClient(
    { app: 'data-density="touch"' },
    `
import { useRef } from 'react'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Dialog } from '@monorithm/react/components/dialog'
import { AnnouncerProvider, useAnnounce } from '@monorithm/react/contexts/announcer-context'
function App() {
  const announce = useAnnounce()
  const native = useRef(null)
  return (
    <main>
      <button onClick={() => announce('Saved')}>Save</button>
      <Dialog trigger={<button>Open the dialog</button>} title="Delete this order?" confirmLabel="Delete" cancelLabel="Cancel" onConfirm={() => announce('Order deleted')} />
      <BottomSheet title="Share" trigger={<button>Open the sheet</button>}><button onClick={() => announce('Link copied')}>Copy the link</button></BottomSheet>
      <button onClick={() => native.current.showModal()}>Open the native dialog</button>
      <dialog ref={native} aria-label="Native"><button onClick={() => announce('Copied')}>Copy</button></dialog>
    </main>
  )
}
const cells = { app: <AnnouncerProvider><App /></AnnouncerProvider> }
`,
  )
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

const phone = { width: 390, height: 844 }
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
/** Waits until a live region has the text. Then it gives the place of the region, and tells if the accessibility tree has it. */
async function message(page: Page, text: string): Promise<{ place: string; inTree: boolean }> {
  const region = page.locator('[data-mono="announcer"]', { hasText: text })
  await region.waitFor({ state: 'attached' })
  const place = await region.evaluate((el) => el.closest('dialog, [role="dialog"], [role="alertdialog"]')?.tagName ?? 'page')
  const cdp = await page.context().newCDPSession(page)
  const { result } = await cdp.send('Runtime.evaluate', { expression: `document.querySelector('[data-mono="announcer"]:not(:empty)')` })
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId as string, fetchRelatives: false })
  return { place, inTree: nodes[0]?.ignored === false }
}

describe('announcer in Chrome', () => {
  it('announcer: a message is in the modal surface that is open, and it does not change the layout of the surface', async () => {
    const page = await client.open(phone)
    await press(page, 'Save')
    expect(await message(page, 'Saved')).toEqual({ place: 'page', inTree: true })
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([390, 844])
    await press(page, 'Open the sheet')
    const sheet = '[data-mono="bottom-sheet"]'
    // The sheet moves to its place first.
    await page.waitForFunction(
      (selector) => {
        const [before, y] = [document.body.dataset.y, String(document.querySelector(selector)?.getBoundingClientRect().y)]
        document.body.dataset.y = y
        return y !== 'undefined' && y === before
      },
      sheet,
      { polling: 100 },
    )
    const look = async () => [await box(page, sheet), await page.locator(sheet).evaluate((el) => [el.scrollWidth, el.scrollHeight])]
    const before = await look()
    await press(page, 'Copy the link')
    expect(await message(page, 'Link copied')).toEqual({ place: 'DIV', inTree: true })
    expect(await look()).toEqual(before)
  })

  it('announcer: a native modal dialog also gets the message', async () => {
    const page = await client.open(phone)
    await press(page, 'Open the native dialog')
    await press(page, 'Copy')
    expect(await message(page, 'Copied')).toEqual({ place: 'DIALOG', inTree: true })
  })

  it('announcer: a message that comes when a dialog closes waits for the end of the motion, and then it is on the page', async () => {
    const page = await client.open(phone)
    await press(page, 'Open the dialog')
    await press(page, 'Delete')
    expect(await message(page, 'Order deleted')).toEqual({ place: 'page', inTree: true })
    expect(await page.locator('[role="alertdialog"], [role="dialog"]').count()).toBe(0)
    // The live regions of the dialog went away with it.
    expect(await page.locator('[data-mono="announcer"]').count()).toBe(2)
  })
})

describe('the messages of the components in Chrome', () => {
  let app: Client
  beforeAll(async () => {
    app = await openClient(
      { app: 'data-density="touch"' },
      `
import { useState } from 'react'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Dialog } from '@monorithm/react/components/dialog'
import { FileUpload } from '@monorithm/react/components/file-upload'
import { NotificationBell } from '@monorithm/react/components/notification-list'
import { PhoneField } from '@monorithm/react/components/phone-field'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { AnnouncerProvider } from '@monorithm/react/contexts/announcer-context'
const at = (n) => ({ id: 'n' + n, title: 'File ' + n, time: '10:3' + n, dateTime: '2026-11-15T10:3' + n + 'Z', unread: true })
function App() {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([at(1)])
  const info = () => toast.add({ tone: 'info', title: 'New order' })
  const danger = () => toast.add({ tone: 'danger', title: 'Order not sent' })
  const openWithToast = () => { danger(); setOpen(true) }
  return (
    <main>
      <NotificationBell groups={[{ label: 'Today', items }]} />
      <button onClick={openWithToast}>Send</button>
      <Dialog trigger={<button>Delete the order</button>} title="Delete this order?" description="It goes away." confirmLabel="Delete" cancelLabel="Cancel" onConfirm={info} />
      <BottomSheet title="Share" open={open} onOpenChange={setOpen} trigger={<button>Open the sheet</button>}>
        <button onClick={info}>Order</button>
        <button onClick={danger}>Fail</button>
        <button onClick={() => setItems([at(2), at(1)])}>Arrive</button>
        <button onClick={() => window.end()}>End the upload</button>
        <PhoneField label="Phone" />
      </BottomSheet>
      <FileUpload label="Files" accept=".txt" onUpload={() => new Promise((end) => { window.end = end })} />
    </main>
  )
}
const cells = { app: <AnnouncerProvider><ToastProvider><App /></ToastProvider></AnnouncerProvider> }
`,
    )
  }, 60_000)
  afterAll(async () => {
    await app?.browser.close()
  })

  /** Waits until a live region has the text. Then it gives the place of each live region that has it. */
  async function speakers(page: Page, text: string): Promise<string[]> {
    const live = '[aria-live="polite"], [aria-live="assertive"], [role="alert"], [role="status"]:not([aria-live="off"])'
    await page.locator('[data-mono="announcer"], [data-part="announcer"], [role="alert"]', { hasText: text }).first().waitFor({ state: 'attached' })
    return page.evaluate(
      ([selector, words]) =>
        [...document.querySelectorAll(selector as string)]
          .filter((el) => el.textContent?.includes(words as string))
          .map((el) => `${el.closest('[aria-modal="true"]') ? 'surface' : 'page'} ${el.getAttribute('aria-live') ?? el.getAttribute('role')}`),
      [live, text],
    )
  }

  it('toast/announce, toast/announce-danger: while a sheet is open, one live region has the message, and it is in the sheet', async () => {
    const page = await app.open(phone)
    await press(page, 'Open the sheet')
    await press(page, 'Order')
    expect(await speakers(page, 'New order.')).toEqual(['surface polite'])
    await press(page, 'Fail')
    expect(await speakers(page, 'Order not sent')).toEqual(['surface assertive'])
    // The toast shows above the sheet.
    expect(await page.locator('[data-mono="toast"][data-part="container"]').count()).toBe(2)
  })

  it('notification-list/arrival, file-upload/announce: while a sheet is open, the message is in the sheet', async () => {
    const page = await app.open(phone)
    await page.locator('input[type="file"]').setInputFiles({ name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('list') })
    await press(page, 'Open the sheet')
    await press(page, 'Arrive')
    expect(await speakers(page, 'File 2')).toEqual(['surface polite'])
    await press(page, 'End the upload')
    expect(await speakers(page, 'list.txt is ready')).toEqual(['surface polite'])
  })

  it('toast/announce: a toast of the confirm action of a dialog comes after the end of the motion, on the page', async () => {
    const page = await app.open(phone)
    await press(page, 'Delete the order')
    await press(page, 'Delete')
    expect(await speakers(page, 'New order.')).toEqual(['page polite'])
    expect(await page.locator('[role="alertdialog"]').count()).toBe(0)
  })

  it('toast/announce-danger: a danger toast of the event that opens a sheet is in the sheet, and it is not an alert', async () => {
    const page = await app.open(phone)
    await press(page, 'Send')
    await page.locator('[data-mono="announcer"]', { hasText: 'Order not sent' }).waitFor({ state: 'attached' })
    expect(await speakers(page, 'Order not sent')).toEqual(['surface assertive'])
  })

  it('announcer, toast/announce: a full-screen list above a sheet hides the sheet, thus the message is on the page', async () => {
    const page = await app.open(phone)
    await press(page, 'Open the sheet')
    await page.locator('[role="dialog"] [data-mono="phone-field"] button').first().click()
    await page.locator('[aria-hidden="true"] [aria-modal="true"], [aria-hidden="true"][aria-modal="true"]').waitFor({ state: 'attached' })
    await page.getByRole('button', { name: 'Order', exact: true, includeHidden: true }).evaluate((el) => (el as HTMLElement).click())
    expect(await speakers(page, 'New order.')).toEqual(['page polite'])
  })
})
