// @vitest-environment node
// The announcer in a real Chrome, with the real dialog and the real sheet: a message must be in the accessibility tree while a
// modal surface is open, and directly after it closes. The rules of the queue are in src/contexts/announcer-context.test.tsx.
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
