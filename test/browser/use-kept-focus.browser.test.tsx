// The browser test of useKeptFocus: the components that remove their own elements, in a real Chrome. Chrome moves the focus
// to the body later than jsdom, and it sends different events when the element with the focus goes away. Each test name
// starts with the id of a clause of the contract of the component.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'

let client: Client

beforeAll(async () => {
  client = await openClient(
    { tabs: '', bar: '', load: '', card: '' },
    `
import { useState } from 'react'
import { Card, CardHeader } from '@monorithm/react/components/card'
import { Skeleton, SkeletonShape } from '@monorithm/react/components/progress'
import { TabBar } from '@monorithm/react/components/tab-bar'
import { Tabs } from '@monorithm/react/components/tabs'

function Views() {
  const [value, setValue] = useState('posts')
  return (
    <Tabs
      label="Folder"
      value={value}
      onValueChange={setValue}
      tabs={[
        { value: 'files', label: 'Files', panel: <p>The files</p> },
        { value: 'posts', label: 'Posts', panel: <button onClick={() => setValue('files')}>Go to the files</button> },
      ]}
    />
  )
}

const Router = (props) => <a {...props} />

function Bar() {
  const [state, setState] = useState('all')
  const inbox = { value: 'inbox', label: 'Inbox', icon: null, href: '#inbox', disabled: state === 'disabled' }
  const three = ['home', 'orders', 'create'].map((value) => ({ value, label: value, icon: null, href: '#' + value }))
  return (
    <div onKeyDown={(event) => event.key === 'd' ? setState('disabled') : event.key === 'r' ? setState('removed') : undefined}>
      <TabBar label="Main" current="home" destinations={state === 'removed' ? three : [...three, inbox]} render={(props) => <Router {...props} />} />
    </div>
  )
}

function Load() {
  const [loading, setLoading] = useState(false)
  return (
    <>
      <Skeleton label="Loading the items" loading={loading} shapes={<SkeletonShape />}>
        <button onClick={() => setLoading(true)}>Load again</button>
      </Skeleton>
      <button>Help</button>
    </>
  )
}

function Order() {
  const [sent, setSent] = useState(false)
  const target = sent ? { render: <Router href="#order" /> } : { onClick: () => setSent(true) }
  return (
    <Card {...target}>
      <CardHeader level={3} title="Order 12" />
    </Card>
  )
}

const cells = { tabs: <Views />, bar: <Bar />, load: <Load />, card: <Order /> }
`,
  )
})

afterAll(() => client?.browser.close())

/** The text of the element with the focus, after the browser painted two frames. */
const focused = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
    const active = document.activeElement
    return active === document.body ? 'body' : `${active?.getAttribute('role') ?? active?.localName}: ${active?.querySelector('[data-part="label"] > span')?.textContent ?? active?.textContent}`
  })

it('tabs/focus-stays: a control in the panel that selects a different tab gives the focus to that tab', async () => {
  const page = await client.open()
  await page.getByRole('button', { name: 'Go to the files' }).focus()
  await page.keyboard.press('Enter')
  expect(await focused(page)).toBe('tab: Files')
  // The panel of the last tab goes out in a cross-fade. The focus is there also after it.
  await page.getByRole('button', { name: 'Go to the files' }).waitFor({ state: 'detached' })
  expect(await focused(page)).toBe('tab: Files')
  await page.close()
})

it('tab-bar/focus-stays: the focus stays on a destination that becomes disabled, and goes to the current one when it goes away', async () => {
  const page = await client.open()
  await page.getByRole('link', { name: 'Inbox' }).focus()
  await page.keyboard.press('d')
  expect(await page.getByRole('link', { name: 'Inbox' }).getAttribute('aria-disabled')).toBe('true')
  expect(await focused(page)).toBe('link: Inbox')
  await page.keyboard.press('r')
  expect(await focused(page)).toBe('a: home')
  await page.close()
})

it('progress/focus-stays: a load that starts in the content gives the focus to the next item after the region', async () => {
  const page = await client.open()
  await page.getByRole('button', { name: 'Load again' }).focus()
  await page.keyboard.press('Enter')
  expect(await focused(page)).toBe('button: Help')
  await page.close()
})

it('card/focus-stays: a button card that becomes a link keeps the focus', async () => {
  const page = await client.open()
  await page.getByRole('button', { name: 'Order 12' }).focus()
  await page.keyboard.press('Enter')
  expect(await focused(page)).toBe('a: Order 12')
  await page.close()
})
