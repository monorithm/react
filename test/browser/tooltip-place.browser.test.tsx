// @vitest-environment node
// The browser test of the Tooltip in special places, for example at a trigger that moves or that goes away. Some triggers are as
// high as the window, or in a shadow root. Each test name starts with the id of a clause of the contract.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'

let client: Client
const TIP = '[role="tooltip"]'
const at = (top: number, more = '') => `data-density="pointer" style="position:absolute;left:300px;top:${top}px;width:400px;${more}"`

beforeAll(async () => {
  client = await openClient(
    {
      rows: at(300),
      list: 'data-density="pointer" style="position:fixed;inset:0;overflow:auto"',
      move: at(300),
      shadow: at(300),
      inside: at(300),
      first: '',
      low: '',
      closed: at(300),
      tall: at(5),
      cut: at(300),
      slides: at(300),
      table: at(300),
      grow: at(300),
      options: at(300),
      zoom: at(300),
      menu: at(300),
      popover: at(300),
      combobox: at(300),
      date: at(300),
      button: at(300),
      chip: at(300),
      avatar: at(300),
      icon: at(300),
      other: at(300),
    },
    `
import { useEffect, useRef, useState } from 'react'
import { AvatarButton } from '@monorithm/react/components/avatar'
import { Button } from '@monorithm/react/components/button'
import { Chip } from '@monorithm/react/components/chip'
import { Combobox } from '@monorithm/react/components/combobox'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { Dialog } from '@monorithm/react/components/dialog'
import { IconButton } from '@monorithm/react/components/icon-button'
import { Menu } from '@monorithm/react/components/menu'
import { Popover } from '@monorithm/react/components/popover'
import { Tooltip } from '@monorithm/react/components/tooltip'
import { IconMore, IconSidebar } from '@monorithm/react/icons'
const icon = <IconSidebar />
const rows = '.row{display:flex;height:48px;align-items:center;justify-content:space-between}.row span{display:none}.row:hover span{display:flex}'
function List() {
  const [banner, setBanner] = useState(false)
  Object.assign(window, { showBanner: () => setBanner(true) })
  return <>{banner ? <div style={{ height: 48 }}>The connection is back</div> : null}<div style={{ height: 200 }} /><div style={{ paddingLeft: 200 }}><IconButton label="Delete" icon={icon} /></div></>
}
/** An app in a shadow root. */
function Shadow() {
  const host = useRef(null)
  useEffect(() => {
    const root = host.current.attachShadow({ mode: 'open' })
    const box = document.createElement('div')
    root.append(...[...document.querySelectorAll('style')].map((style) => style.cloneNode(true)), box)
    createRoot(box).render(<div id="in" style={{ padding: 60 }}><IconButton label="Save" icon={icon} /><input id="field" aria-label="Name" /><p id="text">A text</p></div>)
  }, [])
  return <div ref={host} />
}
/** An icon of a different library, with its own shadow root. */
class OwnIcon extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: 'open' }).innerHTML = '<div style="width:16px;height:16px;display:flex"><i style="width:8px"></i><b style="width:8px"></b></div>'
  }
}
customElements.define('own-icon', OwnIcon)
/** A list that shows 10 px of its trigger, below a line that comes and goes. */
function Cut() {
  const [line, setLine] = useState(false)
  Object.assign(window, { showLine: setLine })
  return <>{line ? <div style={{ height: 20 }}>The connection is back</div> : null}<div tabIndex={-1} style={{ height: 60, overflow: 'auto' }}><div style={{ height: 50 }} /><IconButton label="Delete" icon={icon} /><div style={{ height: 600 }} /></div></>
}
/** A row of slides that the app moves. The box cuts the third one. */
function Slides() {
  const [x, slide] = useState(0)
  Object.assign(window, { slide })
  return <div style={{ overflow: 'hidden' }}><div style={{ display: 'flex', gap: 8, transform: 'translateX(' + x + 'px)', transition: 'transform 300ms' }}>{[1, 2, 3].map((slide) => <Tooltip key={slide} label={'Open slide ' + slide}><button type="button" style={{ flex: 'none', width: 160, height: 60 }}>{slide}</button></Tooltip>)}</div></div>
}
/** A table with a separate header: the scroll of the rows moves the header, with no render. */
function Table() {
  const head = useRef(null)
  return <><div style={{ overflow: 'hidden' }}><div ref={head} style={{ width: 1200 }}><Tooltip label="Sort by the name"><button type="button" style={{ width: 120, height: 30 }}>Name</button></Tooltip></div></div><div id="body" tabIndex={-1} style={{ height: 100, overflow: 'auto' }} onScroll={(event) => { head.current.style.transform = 'translateX(' + -event.currentTarget.scrollLeft + 'px)' }}><div style={{ width: 1200, height: 400 }}>Rows</div></div></>
}
/** A tip of the first render in a section that the app opens later. */
function Closed() {
  const [open, setOpen] = useState(false)
  const section = useRef(null)
  useEffect(() => { if (open) section.current.animate([{ transform: 'translateX(200px)' }, { transform: 'none' }], 200) }, [open])
  useEffect(() => { Object.assign(window, { openSection: () => setOpen(true), told: [] }) }, [])
  return <section ref={section} hidden={!open}><Tooltip label="Start here" defaultOpen onOpenChange={(next) => window.told.push(next)}><Button>New order</Button></Tooltip></section>
}
const cities = ['Accra', 'Kumasi', 'Tamale', 'Ho']
function Options() {
  const [one, setOne] = useState('Accra')
  const [more, setMore] = useState(['Accra'])
  const [shows, setShows] = useState(false)
  Object.assign(window, { chosen: { one, more }, shows })
  return <><Tooltip label="The city of the shop" onOpenChange={setShows}><select id="one" size={4} value={one} onChange={(event) => setOne(event.target.value)}>{cities.map((city) => <option key={city}>{city}</option>)}</select></Tooltip><Tooltip label="The cities of the shops"><select id="more" multiple value={more} onChange={(event) => setMore([...event.target.selectedOptions].map((option) => option.value))}>{cities.map((city) => <option key={city}>{city}</option>)}</select></Tooltip></>
}
/** A tip of the first render, and a dialog. */
const First = ({ top }) => <div style={{ height: 3000, paddingTop: top }}><Tooltip label="Start here" defaultOpen><Button>New</Button></Tooltip><div style={{ position: 'fixed', top: 300, left: 300 }}><Dialog trigger={<Button>Open</Button>} title="Delete the file?" /></div></div>
const cells = {
  rows: <><style>{rows}</style>{['One', 'Two', 'Three'].map((row) => <div className="row" key={row}>{row}<span><IconButton label={'Delete ' + row} icon={icon} /></span></div>)}</>,
  list: <List />,
  move: <div id="mover" style={{ width: 'max-content' }}><IconButton label="Save" icon={icon} /></div>,
  shadow: <Shadow />,
  // The target of an IconButton covers its icon. Nothing covers this one.
  inside: <Tooltip label="Save"><button type="button" style={{ padding: 8 }}><own-icon /></button></Tooltip>,
  first: <First top={0} />,
  low: <First top={2000} />,
  closed: <Closed />,
  tall: <Tooltip label="Drag to resize"><button type="button" onClick={() => (document.body.dataset.pressed = 'yes')} style={{ width: 200, height: 710 }}>Resize</button></Tooltip>,
  cut: <Cut />,
  slides: <Slides />,
  table: <Table />,
  grow: <><style>{'.grow{width:240px;height:160px;transition:scale 200ms}.grow:hover{scale:1.1}'}</style><Tooltip label="Open the order"><button type="button" className="grow">Order</button></Tooltip></>,
  options: <Options />,
  zoom: <IconButton label="Save" icon={icon} />,
  menu: <Menu label="More actions" icon={<IconMore />} items={[{ label: 'Print' }, { label: 'Share' }]} />,
  popover: <Popover title="Details" trigger={<Tooltip label="Show the details"><Button>Details</Button></Tooltip>}>A text</Popover>,
  combobox: <Combobox label="Color" options={[{ value: 'blue', label: 'Blue' }, { value: 'red', label: 'Red' }]} />,
  date: <DatePicker label="Day" locale="en" today="2026-11-20" native={false} />,
  button: <Tooltip label="Save" keys="Ctrl S"><Button>Save</Button></Tooltip>,
  chip: <Tooltip label="On sale" keys="S"><Chip>On sale</Chip></Tooltip>,
  avatar: <Tooltip label="Account"><AvatarButton name="Alex Kim" /></Tooltip>,
  icon: <Tooltip label="Search" keys="Ctrl K"><IconButton label="Search" icon={icon} /></Tooltip>,
  other: <Tooltip label="Save the list" keys="Ctrl S"><Button>Save</Button></Tooltip>,
}
`,
  )
}, 90_000)

afterAll(async () => {
  await client?.browser.close()
})

/** A page with one cell. */
async function open(id: string): Promise<Page> {
  const page = await client.open({ only: [id] })
  await page.evaluate((only) => {
    for (const element of document.querySelectorAll('body > div[id]')) if (element.id !== only) element.remove()
  }, id)
  return page
}
/** The tips that show. A tip in its exit is not in the result. */
const tips = (page: Page) => page.evaluate((s) => [...document.querySelectorAll(`${s}:not([data-ending-style])`)].map((tip) => tip.textContent), TIP)
const shown = (page: Page, text?: string) => page.waitForFunction(([s, t]) => {
  const tip = [...document.querySelectorAll(s as string)].find((one) => !t || one.textContent === t)
  return tip?.matches(':not([data-starting-style], [data-ending-style])') && tip.getAnimations().length === 0
}, [TIP, text])
const gone = (page: Page) => page.waitForFunction((s) => !document.querySelector(s), TIP)
async function hover(page: Page, selector: string, text?: string) {
  await page.hover(selector)
  await shown(page, text)
}
/** The gap between the trigger and the tip above it, and the distance between their centers. */
const offset = (page: Page, trigger: string) =>
  page.evaluate(
    ([t, s]) => {
      const [a, b] = [t, s].map((selector) => document.querySelector(selector as string)!.getBoundingClientRect()) as [DOMRect, DOMRect]
      return [a.top - b.bottom, a.left + a.width / 2 - b.left - b.width / 2].map((value) => Math.abs(Math.round(value)))
    },
    [trigger, TIP],
  )

describe.concurrent('Tooltip in special places', () => {
  it('tooltip/position: the tip stays at its trigger when new content above it, or an animation, moves the trigger', async ({ expect }) => {
    const list = await open('list')
    await list.keyboard.press('Tab')
    await shown(list)
    expect(await offset(list, ':focus')).toEqual([6, 0])
    const { y } = (await list.locator(':focus').boundingBox())!
    await list.evaluate('window.showBanner()')
    await expect.poll(async () => [(await list.locator(':focus').boundingBox())!.y - y, ...(await offset(list, ':focus'))]).toEqual([48, 6, 0])

    const move = await open('move')
    await move.keyboard.press('Tab')
    await shown(move)
    await move.evaluate(() => document.getElementById('mover')!.animate([{ transform: 'none' }, { transform: 'translateX(200px)' }], { duration: 200, fill: 'forwards' }).finished.then(() => undefined))
    await expect.poll(() => offset(move, ':focus')).toEqual([6, 0])
  })

  /** The change of the left edge or of the top edge of a trigger, and the offset of its tip. */
  const moved = (page: Page, trigger: string, edge: 'left' | 'top') =>
    page.locator(trigger).evaluate((element, side) => element.getBoundingClientRect()[side], edge).then(async (start) => async () => [
      Math.round((await page.locator(trigger).evaluate((element, side) => element.getBoundingClientRect()[side], edge)) - start),
      ...(await offset(page, trigger)),
    ])

  it('tooltip/position: the tip stays at a trigger that a box cuts, when the same part of it is in view after a move', async ({ expect }) => {
    const cut = await open('cut')
    await cut.keyboard.press('Tab')
    await shown(cut)
    const down = await moved(cut, ':focus', 'top')
    await cut.evaluate('window.showLine(true)')
    await expect.poll(down).toEqual([20, 6, 0])

    const slides = await open('slides')
    const { x, y } = (await slides.locator('#slides button').nth(2).boundingBox())!
    await slides.mouse.move(x + 40, y + 30)
    await shown(slides, 'Open slide 3')
    const along = await moved(slides, '#slides button:nth-of-type(3)', 'left')
    await slides.evaluate('window.slide(-60)')
    await expect.poll(along).toEqual([-60, 6, 0])

    const table = await open('table')
    await table.evaluate(() => { document.getElementById('body')!.scrollLeft = 80 })
    await expect.poll(() => table.locator('#table button').evaluate((button) => button.getBoundingClientRect().left)).toBe(220)
    await table.mouse.move(320, 315)
    await shown(table)
    const back = await moved(table, '#table button', 'left')
    await table.evaluate(() => { document.getElementById('body')!.scrollLeft = 20 })
    await expect.poll(back).toEqual([60, 6, 0])
  })

  it('tooltip/position and tooltip/stay: the tip stays at a trigger that becomes smaller when the pointer goes onto the tip', async ({ expect }) => {
    const page = await open('grow')
    await hover(page, '#grow button')
    const width = () => page.locator('#grow button').evaluate((button) => Math.round(button.getBoundingClientRect().width))
    await expect.poll(async () => [await width(), ...(await offset(page, '#grow button'))]).toEqual([264, 6, 0])
    const tip = (await page.locator(TIP).boundingBox())!
    await page.mouse.move(tip.x + tip.width / 2, tip.y + tip.height / 2, { steps: 20 })
    await expect.poll(async () => [await width(), ...(await offset(page, '#grow button'))]).toEqual([240, 6, 0])
    expect(await tips(page)).toEqual(['Open the order'])
  })

  it('tooltip/position: a tip of the first render waits for its trigger in a section that is not open', async ({ expect }) => {
    const page = await open('closed')
    await page.locator(TIP).waitFor({ state: 'attached' })
    await page.waitForTimeout(200)
    const seen = () => page.evaluate((s) => document.querySelector(s)?.checkVisibility({ visibilityProperty: true }), TIP)
    expect(await seen()).toBe(false)
    await page.evaluate('window.openSection()')
    // The section moves to its place in 200 ms.
    await page.waitForTimeout(400)
    await expect.poll(async () => [await seen(), ...(await offset(page, '#closed button'))]).toEqual([true, 6, 0])
    expect(await page.evaluate('window.told')).toEqual([])
  })

  it('tooltip/position: the tip of an action that its row hides does not jump during its exit', async ({ expect }) => {
    const page = await open('rows')
    const row = await page.locator('.row').nth(1).boundingBox()
    const y = row!.y + row!.height / 2
    await page.mouse.move(400, y)
    await page.mouse.move(684, y, { steps: 4 })
    await shown(page)
    const before = await page.evaluate((s) => document.querySelector(s)!.getBoundingClientRect().left, TIP)
    const places = page.evaluate(
      (s) =>
        new Promise<number[]>((resolve) => {
          const seen: number[] = []
          const look = () => {
            const tip = document.querySelector(s)
            if (!tip) return resolve(seen)
            seen.push(tip.getBoundingClientRect().left)
            requestAnimationFrame(look)
          }
          look()
        }),
      TIP,
    )
    await page.mouse.move(400, y + 48, { steps: 3 })
    expect([...new Set(await places)]).toEqual([before])
  })

  it('tooltip/position: the tip of a trigger as high as the window is in the window, and the property zoom does not move a tip', async ({ expect }) => {
    const tall = await open('tall')
    await hover(tall, '#tall button')
    expect(await tall.evaluate((s) => { const { top, bottom } = document.querySelector(s)!.getBoundingClientRect(); return top >= 0 && bottom <= innerHeight }, TIP)).toBe(true)

    const zoom = await open('zoom')
    await zoom.evaluate(() => { document.documentElement.style.zoom = '1.25' })
    await hover(zoom, '#zoom button')
    expect(await offset(zoom, '#zoom button')).toEqual([8, 0])
  })

  it('tooltip/press: a press on a trigger as high as the window operates, also where the tip is on the trigger', async ({ expect }) => {
    const page = await open('tall')
    await page.mouse.move(400, 18)
    await shown(page)
    const { y, height } = (await page.locator(TIP).boundingBox())!
    expect(y < 18 && y + height > 18).toBe(true)
    await page.mouse.down()
    await page.mouse.up()
    await gone(page)
    expect(await page.evaluate(() => document.body.dataset.pressed)).toBe('yes')
  })

  it('tooltip/press: a list of the browser keeps the option that the user presses for some time while the tip shows', async ({ expect }) => {
    const page = await open('options')
    const chosen: unknown[] = []
    for (const id of ['one', 'more']) {
      // The third row, and then the second row: at the second press, the list already has the focus.
      for (const row of [2.5, 1.5]) {
        // The four rows have the same height. Safari gives no box for an option.
        const list = (await page.locator(`#${id}`).boundingBox())!
        await page.mouse.move(list.x + 10, list.y + (list.height / 4) * row)
        await shown(page, id === 'one' ? 'The city of the shop' : 'The cities of the shops')
        await page.mouse.down()
        await page.waitForTimeout(250)
        await page.mouse.up()
        await gone(page)
        await page.mouse.move(5, 5)
        chosen.push(await page.evaluate(`window.chosen.${id}`))
      }
    }
    expect(chosen).toEqual(['Tamale', 'Kumasi', ['Tamale'], ['Kumasi']])
  })

  it('tooltip/delay, tooltip/press, and tooltip/focus: the tip of a trigger in a shadow root goes away', async ({ expect }) => {
    const page = await open('shadow')
    await hover(page, '#in button')
    // The pointer goes onto the tip, and back onto the trigger: the tip stays.
    await page.hover('[role="tooltip"]')
    await page.hover('#in button')
    await page.waitForTimeout(150)
    expect(await tips(page)).toEqual(['Save'])
    await page.hover('#in #text')
    await gone(page)
    await hover(page, '#in button')
    await page.mouse.down()
    await gone(page)
    await page.mouse.up()
    await page.mouse.move(5, 5)
    await page.focus('#in #field')
    await page.keyboard.press('Shift+Tab')
    await shown(page)
    expect(await tips(page)).toEqual(['Save'])
    await page.keyboard.press('Tab')
    await gone(page)
  })

  it('tooltip/delay: the tip stays while the pointer moves on an icon that has its own shadow root', async ({ expect }) => {
    const page = await open('inside')
    const icon = (await page.locator('#inside own-icon').boundingBox())!
    await page.mouse.move(icon.x + 2, icon.y + 8)
    await shown(page)
    // The pointer goes from one part of the shadow root to the other one.
    for (const x of [14, 4, 12]) await page.mouse.move(icon.x + x, icon.y + 8)
    await page.waitForTimeout(200)
    expect(await tips(page)).toEqual(['Save'])
  })

  it('tooltip/position and tooltip/escape: a tip of the first render goes away with its trigger, and Escape is then for the dialog', async ({ expect }) => {
    const page = await open('first')
    await shown(page)
    await page.evaluate(() => window.scrollTo(0, 1500))
    await gone(page)
    // The trigger is out of view from the start: its tip is in the page, but the user does not see it.
    const low = await open('low')
    await shown(low)
    await low.locator('button', { hasText: 'Open' }).evaluate((button: HTMLElement) => button.click())
    await low.locator('[role="alertdialog"], [role="dialog"]').waitFor()
    await low.waitForTimeout(300)
    expect(await tips(low)).toEqual(['Start here'])
    await low.keyboard.press('Escape')
    await low.locator('[role="alertdialog"], [role="dialog"]').waitFor({ state: 'detached', timeout: 3000 })
    expect(await low.locator('[role="alertdialog"], [role="dialog"]').count()).toBe(0)
  })

  it.each([
    ['menu', '#menu button', '#menu button', 'ArrowDown'],
    ['popover', '#popover button', '#popover button', 'Enter'],
    ['combobox', '#combobox input', '#combobox button[aria-haspopup]', 'b'],
    ['date', '#date input', '#date button[aria-haspopup]', 'ArrowDown'],
  ])('tooltip/press: the tip goes away when a key opens the popup of its trigger: %s', async (id, field, trigger, key) => {
    const page = await open(id)
    await page.locator(field).first().focus()
    await hover(page, trigger)
    await page.keyboard.press(key)
    await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('aria-expanded') === 'true', trigger)
    await gone(page)
    // It does not come back while the pointer moves on the trigger.
    const box = (await page.locator(trigger).first().boundingBox())!
    await page.mouse.move(box.x + 5, box.y + 5, { steps: 3 })
    await page.waitForTimeout(700)
    expect(await tips(page)).toEqual([])
  })

  it.each([
    ['button', 'Save | Ctrl S'],
    ['chip', 'On sale | S'],
    ['avatar', 'Account | '],
    ['icon', 'Search | Ctrl K'],
    ['other', 'Save | Save the list Ctrl S'],
  ])('tooltip/role: a text that is the name of the trigger is not also its description: %s', async (id, expected) => {
    const page = await open(id)
    const cdp = await page.context().newCDPSession(page)
    /** The name and the description that Chrome gives to assistive technology. */
    const heard = async () => {
      const { root } = await cdp.send('DOM.getDocument')
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#${id} button` })
      const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
      return `${nodes[0]?.name?.value} | ${nodes[0]?.description?.value ?? ''}`
    }
    await hover(page, `#${id} button`)
    expect(await heard()).toBe(expected)
    await page.mouse.move(5, 5)
    await gone(page)
    await page.keyboard.press('Tab')
    await shown(page)
    expect(await heard()).toBe(expected)
  })
})
