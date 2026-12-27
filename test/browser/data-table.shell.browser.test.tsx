// @vitest-environment node
// The browser test of the Data table in an App shell, in a real Chrome: the bar with the count and the app bar. Each test name starts
// with the id of a clause of the contract of the Data table.
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'

/** The sample: the place of the table, and the app bar of the phone layout. */
interface Options {
  /**
   * `narrow` is a box that scrolls only in a window of less than 500 px, and not when the root element has `data-free`. `own` is a box
   * that has a state of its own. `fixed` is a box above the app bar. `busy` takes no pointer, and `over` is wider than the window. With
   * `main`, the app gives an overflow to the main element. The others with one word have this overflow.
   */
  place?: 'page' | 'auto' | 'scroll' | 'hidden' | 'clip' | 'narrow' | 'own' | 'fixed' | 'busy' | 'over' | 'main' | 'accordion' | 'sheet' | 'frame'
  /** The shell is in a box that scrolls, or the body scrolls below a root element that does not. The document does not scroll. */
  around?: 'box' | 'body'
  /** With false, the page has no app shell. */
  shell?: false
  /**
   * A control of the app in a cell of each row: a checkbox, the option of an open menu that is above the next row, a button that is
   * wider than the window, or a button of 220 px.
   */
  control?: 'checkbox' | 'option' | 'wide' | 'button'
  /** An app bar of two rows, or no app bar. */
  bar?: 'high' | 'none'
  topInset?: string
  /** The labels of the actions. */
  actions?: string[]
}
declare global {
  interface Window {
    place: (options: Options) => void
    /** The app selects these rows. */
    select: (rows: string[]) => void
    /** The box with a state of its own scrolls. */
    scrolls: () => void
  }
}

let client: Client
beforeAll(async () => {
  client = await openClient(
    { root: 'data-density="touch"' },
    `
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Accordion } from '@monorithm/react/components/accordion'
import { AppBar } from '@monorithm/react/components/app-bar'
import { AppShell } from '@monorithm/react/components/app-shell'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Checkbox } from '@monorithm/react/components/checkbox'
import { DataTable } from '@monorithm/react/components/data-table'
import { IconBox } from '@monorithm/react/icons'

const rows = Array.from({ length: 25 }, (_, i) => ({ id: 'INV-' + (100 + i), client: 'Client ' + i }))
const columns = [
  { id: 'number', header: 'Invoice', type: 'text', value: (r) => r.id, href: (r) => '#' + r.id },
  { id: 'client', header: 'Client', type: 'text', value: (r) => r.client },
]
const groups = [{ label: 'Sell', destinations: ['overview', 'orders'].map((value) => ({ value, label: value, icon: <IconBox />, href: '#' + value })) }]
function Own({ children }) {
  const [style, set] = useState({})
  window.scrolls = () => flushSync(() => set({ height: 360, overflowY: 'auto' }))
  return <div data-part="box" style={style}>{children}</div>
}
/** The app renders into the document of a frame. */
function Framed({ children }) {
  const [body, set] = useState(null)
  return <><iframe title="Invoices" ref={(frame) => set(frame && frame.contentDocument.body)} />{body && createPortal(children, body)}</>
}
/** An app can stop the events of a section. */
const stop = (event) => event.stopPropagation()
const boxed = (overflowY, height) => (table) => <div data-part="box" style={{ height, overflowY }}>{table}</div>
const places = {
  page: (table) => table,
  auto: boxed('auto', 360),
  scroll: boxed('scroll', 360),
  hidden: boxed('hidden'),
  clip: boxed('clip'),
  narrow: (table) => <div className="narrow">{table}</div>,
  own: (table) => <Own>{table}</Own>,
  fixed: (table) => <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'Canvas' }}>{table}</div>,
  busy: (table) => <div style={{ pointerEvents: 'none' }}>{table}</div>,
  over: (table) => <div style={{ width: 700 }}>{table}</div>,
  main: (table) => <><style>{'main{overflow-x:hidden}'}</style>{table}</>,
  accordion: (table) => (
    <div onFocus={stop} onBlur={stop} onKeyDown={stop}>
      <Accordion headingLevel={2} defaultValue={['invoices']} items={[{ value: 'invoices', title: 'Invoices', panel: table }]} />
    </div>
  ),
  sheet: (table) => <BottomSheet title="Invoices" history={false} open>{table}</BottomSheet>,
  frame: (table) => <Framed>{table}</Framed>,
}
const controls = {
  checkbox: (row) => <Checkbox label={'Paid ' + row.id} />,
  option: () => <span>Menu<button data-part="own" style={{ position: 'absolute', top: 60, left: 0, height: 36, width: 160 }}>Archive</button></span>,
  wide: () => <button data-part="own" style={{ width: 900, height: 24 }}>Note</button>,
  button: () => <button data-part="own" style={{ width: 220, height: 24 }}>Note</button>,
}
const cell = (control) => ({ id: 'own', header: 'Own', type: 'custom', cell: (row) => <span style={{ position: 'relative', zIndex: 2 }}>{controls[control](row)}</span> })
const phoneBar = <AppBar variant="primary" title="Orders" />
const bars = { none: null, high: <div>{phoneBar}<div style={{ height: 40, background: 'Canvas' }}>Filters</div></div> }
function Sample() {
  const [{ place = 'page', around, shell: isShell, control, bar, topInset, actions = ['Export selected'] }, set] = useState({})
  const [selected, select] = useState([])
  window.place = (options) => flushSync(() => set(options))
  window.select = (rows) => flushSync(() => select(rows))
  const table = places[place](
    <DataTable label="Invoices" rows={rows} rowId={(r) => r.id} columns={control ? [...columns, cell(control)] : columns} locale="en-GB" empty={{ title: 'No invoices yet' }}
      topInset={topInset} selected={selected} onSelectedChange={select} bulkActions={actions.map((label) => ({ label, onSelect() {} }))} />
  )
  if (isShell === false) return table
  const shell = (
    <AppShell label="Main" current="orders" groups={groups} header={bar === 'none' ? null : <AppBar title="Orders" />} phoneHeader={bar ? bars[bar] : phoneBar}>
      {table}
    </AppShell>
  )
  if (around === 'body') return <><style>{'html{overflow:clip}body{height:100dvh;overflow-y:auto}'}</style>{shell}</>
  return around ? <div data-part="around" style={{ height: '100dvh', overflowY: 'auto' }}>{shell}</div> : shell
}
const cells = { root: <Sample /> }
`,
    // Many apps give this overflow to the body. The window takes it, and the document scrolls.
    '<style>body{margin:0;overflow-x:hidden}@media (width < 500px){:root:not([data-free]) .narrow{height:360px;overflow-y:auto}}</style>',
  )
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

const BAR = '[data-part="bulk-bar"]'
const TOOLBAR = '[data-part="toolbar"]'
const open = async (options: Options = {}): Promise<Page> => {
  const page = await client.open({ width: 390, height: 700, hasTouch: true, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5_000)
  await page.evaluate((next) => window.place(next), options)
  return page
}
/** Touches the text of a row. The target of the full row is above the text. */
const touch = async (page: Page, row: string) => {
  const text = await page.getByText(row, { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON())
  await page.touchscreen.tap(text.x + text.width / 2, text.y + text.height / 2)
}
/** Scrolls the page until the checkbox of a row is at this place, and gives its box. */
const toPlace = (page: Page, row: string, to: number) =>
  page.locator(`[data-row="${row}"] [role="checkbox"]`).evaluate((checkbox, next) => {
    scrollBy(0, checkbox.getBoundingClientRect().top - next)
    return checkbox.getBoundingClientRect().toJSON() as DOMRect
  }, to)
/** With the keys, the checkbox of a row, or a control of the app in this row, gets the focus and shows its ring. */
const byKeys = async (page: Page, row: string, control = '[role="checkbox"]') => {
  await page.locator(`[data-row="${row}"] ${control}`).focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
}
/** Starts the selection with the button, and selects one row. */
const selectOne = async (page: Page) => {
  await page.getByRole('button', { name: 'Select', exact: true }).tap()
  await touch(page, 'INV-102')
  await page.waitForSelector(BAR)
}
const appBar = (page: Page) => page.locator('[data-part="phone-header"]').evaluate((header) => header.getBoundingClientRect().bottom)
const top = (page: Page, selector: string) => page.locator(selector).evaluate((element) => element.getBoundingClientRect().top)
/** The parts of the bar that the user sees and can press: the start with the count, and the end with Clear selection. */
const seen = (page: Page) =>
  page.locator(BAR).evaluate((bar) => {
    const { left, right, top: y, height } = bar.getBoundingClientRect()
    return [left + 24, right - 32].map((x) => bar.contains(document.elementFromPoint(x, y + height / 2)))
  })

/** In the next picture: the space between the ring of the control with the focus and the bar with the count, and the place of this control. */
const focus = (page: Page) =>
  page.evaluate(async (bar) => {
    await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)))
    const own = document.activeElement!.getBoundingClientRect().top
    return [own - 4 - (document.querySelector(bar)?.getBoundingClientRect().bottom ?? 0), own] as const
  }, BAR)

describe('Data table in an App shell in Chrome', () => {
  it('data-table/bulk: on a phone, the bar with the count stays below the app bar, and Clear selection ends the selection there', async () => {
    for (const options of [{}, { bar: 'high' }] as const) {
      const page = await open(options)
      await selectOne(page)
      // A value on the table calculates the style of each row again. A bar with one row needs none.
      expect(await page.locator('[data-mono="data-table"]').getAttribute('style')).toBe(null)
      await page.evaluate(() => scrollTo(0, 500))
      const edge = await appBar(page)
      expect([edge, await top(page, BAR), await seen(page)]).toEqual([options.bar ? 92 : 52, edge, [true, true]])
      await page.getByRole('button', { name: 'Clear selection' }).tap()
      await page.waitForSelector(BAR, { state: 'detached' })
      expect(await page.getByRole('checkbox').count()).toBe(0)
      await page.close()
    }
  })

  it('data-table/bulk: the place of the bar follows the window and the boxes around it only while the bar shows', async () => {
    const page = await open()
    /** Tells if the table reads the main element again after a change of its attributes, and after an event of the window. */
    const reads = () =>
      page.evaluate(async () => {
        const main = document.querySelector('main') as HTMLElement
        const read = window.getComputedStyle
        let count = 0
        window.getComputedStyle = (element, pseudo) => {
          if (element === main) count++
          return read(element, pseudo)
        }
        const answers: boolean[] = []
        for (const change of [() => main.toggleAttribute('data-changed'), () => window.dispatchEvent(new Event('resize'))]) {
          count = 0
          change()
          await new Promise((next) => setTimeout(next))
          answers.push(count > 0)
        }
        window.getComputedStyle = read
        return answers
      })
    await selectOne(page)
    expect(await reads()).toEqual([true, true])
    await page.getByRole('button', { name: 'Clear selection' }).tap()
    await page.waitForSelector(BAR, { state: 'detached' })
    expect(await reads()).toEqual([false, false])
  })

  it('data-table/bulk: the bar also stays below the app bar when a box around the shell scrolls, and not the document', async () => {
    const page = await open({ around: 'box' })
    await selectOne(page)
    await page.locator('[data-part="around"]').evaluate((around) => around.scrollTo(0, 500))
    expect([await appBar(page), await top(page, BAR), await seen(page)]).toEqual([52, 52, [true, true]])
  })

  it('data-table/bulk: in a device with a safe area at the top, the bar with the count stays below it, with an app bar and with none', async () => {
    const page = await open()
    const device = await page.context().newCDPSession(page)
    await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 30, topMax: 30 } })
    await expect.poll(() => appBar(page)).toBe(82)
    await selectOne(page)
    await page.evaluate(() => scrollTo(0, 500))
    await expect.poll(() => top(page, BAR)).toBe(82)
    await page.getByRole('button', { name: 'Clear selection' }).tap()
    await page.evaluate(() => {
      window.place({ bar: 'none' })
      scrollTo(0, 0)
    })
    await selectOne(page)
    await page.evaluate(() => scrollTo(0, 500))
    await expect.poll(() => top(page, BAR)).toBe(30)
  })

  it('data-table/bulk: in a box that scrolls or cuts its content, and in a sheet, the bar is in the place of the toolbar, and then at the top of the box', async () => {
    for (const place of ['auto', 'scroll', 'hidden', 'fixed', 'main', 'accordion', 'sheet'] as const) {
      const page = await open({ place })
      const toolbar = await top(page, TOOLBAR)
      await selectOne(page)
      expect([place, await top(page, BAR), await seen(page)]).toEqual([place, toolbar, [true, true]])
      if (place === 'hidden' || place === 'fixed' || place === 'main' || place === 'accordion') continue
      const edge = await page.locator('[data-mono="data-table"]').evaluate((table) => {
        let box = table.parentElement as HTMLElement
        // The content of a sheet that is not at its full height is hidden: a scroll first makes the sheet higher.
        while (!/auto|scroll|hidden/.test(getComputedStyle(box).overflowY)) box = box.parentElement as HTMLElement
        box.scrollTop = 300
        return box.getBoundingClientRect().top + box.clientTop
      })
      await expect.poll(() => top(page, BAR), { message: place }).toBe(edge)
      expect([place, await seen(page)]).toEqual([place, [true, true]])
      await page.close()
    }
  })

  it('data-table/bulk: a section of an Accordion cuts its content only while no control shows the focus, and the bar follows this', async () => {
    const page = await open({ place: 'accordion' })
    const toolbar = await top(page, TOOLBAR)
    const section = page.locator('[data-mono="accordion"] [data-part="content"]')
    /** How the section shows its content, and the place of the bar at the top of the page and after a scroll. */
    const state = async () => {
      const places: unknown[] = []
      for (const y of [0, 500]) {
        await page.evaluate((to) => scrollTo(0, to), y)
        places.push(await top(page, BAR))
      }
      await page.evaluate(() => scrollTo(0, 0))
      return [await section.evaluate((own) => getComputedStyle(own).overflowY), ...places, await seen(page)]
    }
    const shows = ['visible', toolbar, 52, [true, true]]
    const cuts = ['hidden', toolbar, toolbar - 500, [true, true]]
    // With the keys, the first checkbox shows the focus.
    await page.getByRole('button', { name: 'Select', exact: true }).focus()
    await page.keyboard.press('Enter')
    await page.locator('[data-row="INV-100"] [role="checkbox"]').focus()
    await page.keyboard.press('Space')
    await page.waitForSelector(BAR)
    expect(await state(), 'keys').toEqual(shows)
    // After a touch on a place with no control, nothing has the focus.
    await page.touchscreen.tap(200, 26)
    expect(await state(), 'touch on the app bar').toEqual(cuts)
    // The bar is not on the first row: this row takes a touch.
    await touch(page, 'INV-104')
    await touch(page, 'INV-100')
    const on = () => page.locator('[role="checkbox"][aria-checked="true"]').evaluateAll((all) => all.map((one) => one.closest<HTMLElement>('[data-row]')?.dataset.row))
    expect([await on(), await state()], 'touch on two rows').toEqual([['INV-104'], cuts])
    // In Chrome, a key shows the ring of the checkbox that has the focus, with no event of the focus. In a different browser, it does not.
    await page.keyboard.press('Shift')
    expect([shows, cuts], 'a key').toContainEqual(await state())
    await page.touchscreen.tap(200, 26)
    await page.locator('[data-row="INV-101"] [role="checkbox"]').evaluate((own: HTMLElement & { focus: (options: object) => void }) => own.focus({ focusVisible: true, preventScroll: true }))
    expect(await state(), 'the focus from no control').toEqual(shows)
    // The search field shows the focus. A long press selects a row, and the focus goes from the field to the table with no ring.
    await page.getByRole('button', { name: 'Clear selection' }).tap()
    await page.waitForSelector(BAR, { state: 'detached' })
    await page.locator(TOOLBAR).getByRole('searchbox').tap()
    expect(await section.evaluate((own) => getComputedStyle(own).overflowY)).toBe('visible')
    await page.getByText('INV-103', { exact: true }).evaluate((text) => {
      const { x, y } = text.getBoundingClientRect()
      text.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerType: 'touch', clientX: x + 4, clientY: y + 4 }))
    })
    await page.waitForSelector(BAR)
    await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { isPrimary: true, pointerType: 'touch' })))
    expect(await state(), 'long press').toEqual(cuts)
  })

  it('data-table/focus: in an Accordion, a key shows the ring of the checkbox that the user pressed. The bar comes on it, and the page scrolls', async () => {
    for (const [options, edge] of [[{}, 52], [{ shell: false }, 0]] as const) {
      for (const key of ['ArrowRight', 'Shift']) {
        const page = await open({ place: 'accordion', ...options })
        await page.getByRole('button', { name: 'Select', exact: true }).tap()
        const { x, y } = await toPlace(page, 'INV-110', edge + 30)
        await page.touchscreen.tap(x + 10, y + 10)
        await page.waitForSelector(BAR)
        // The section cuts its content: the bar is at the start of the section, above the window.
        expect([(await top(page, BAR)) < 0, (await focus(page))[1]]).toEqual([true, edge + 30])
        await page.keyboard.press(key)
        const [space] = await focus(page)
        expect([await top(page, BAR), space >= 0], `${edge} ${key}`).toEqual([edge, true])
        // This occurs one time. The user can then scroll the control below the bar, and a key does not bring it back.
        await page.evaluate((to) => scrollBy(0, document.activeElement!.getBoundingClientRect().top - to), edge + 8)
        await page.keyboard.press('Shift')
        expect((await focus(page))[1], `${edge} ${key}`).toBe(edge + 8)
        await page.close()
      }
    }
  })

  it('data-table/focus: in an Accordion, Tab goes from the checkbox that the user pressed to the next one, and the page does not move', async () => {
    const page = await open({ place: 'accordion' })
    await page.getByRole('button', { name: 'Select', exact: true }).tap()
    const { x, y } = await toPlace(page, 'INV-110', 82)
    await page.touchscreen.tap(x + 10, y + 10)
    await page.waitForSelector(BAR)
    const places = () => page.evaluate(() => [scrollY, document.querySelector('[data-row="INV-111"] [role="checkbox"]')!.getBoundingClientRect().top])
    const before = await places()
    await page.keyboard.press('Tab')
    const [space, own] = await focus(page)
    // The bar is now below the app bar, and the next checkbox is below the bar.
    expect([await top(page, BAR), space >= 0, own]).toEqual([52, true, before[1]])
    expect(await places()).toEqual(before)
    await page.close()
  })

  it('data-table/bulk: the bar keeps its place when the app or the width of the window changes the box around the table', async () => {
    const page = await open({ place: 'clip' })
    await selectOne(page)
    await page.evaluate(() => window.place({ place: 'auto' }))
    expect([await top(page, BAR), await seen(page)]).toEqual([await top(page, TOOLBAR), [true, true]])
    await page.evaluate(() => window.place({ place: 'clip' }))
    await page.evaluate(() => scrollTo(0, 500))
    expect([await top(page, BAR), await seen(page)]).toEqual([52, [true, true]])

    // The table gets no new render: the box has it as its children.
    const own = await open({ place: 'own' })
    await selectOne(own)
    await own.evaluate(() => window.scrolls())
    expect([await top(own, BAR), await seen(own)]).toEqual([await top(own, TOOLBAR), [true, true]])

    const wider = await open({ place: 'narrow' })
    await selectOne(wider)
    expect(await top(wider, BAR)).toBe(await top(wider, TOOLBAR))
    // An attribute of the root element can also change the box, for example the theme.
    const free = () => wider.evaluate(() => {
      document.documentElement.toggleAttribute('data-free')
      scrollTo(0, 500)
    })
    await free()
    expect(await top(wider, BAR)).toBe(52)
    await free()
    expect(await top(wider, BAR)).toBe(await top(wider, TOOLBAR))
    await wider.setViewportSize({ width: 600, height: 700 })
    await wider.evaluate(() => scrollTo(0, 500))
    await expect.poll(() => top(wider, BAR)).toBe(52)
    expect(await seen(wider)).toEqual([true, true])
  })

  it('data-table/bulk: topInset of the app sets the place of the bar in the page and in a box, and an empty value sets nothing', async () => {
    for (const [options, space] of [[{ topInset: '80px' }, 80], [{ topInset: '' }, 52], [{ place: 'auto', topInset: '10px' }, 10], [{ place: 'auto', topInset: '' }, 0]] as const) {
      const page = await open(options)
      await selectOne(page)
      const edge = await page.evaluate(() => {
        const box = document.querySelector('[data-part="box"]')
        ;(box ?? document.documentElement).scrollTop = 400
        return box?.getBoundingClientRect().top ?? 0
      })
      await expect.poll(async () => (await top(page, BAR)) - edge, { message: JSON.stringify(options) }).toBe(space)
      await page.close()
    }
  })

  it('data-table/focus: the bar with the count does not show on the checkbox that the user presses with a key or a finger', async () => {
    // With the keys, the user goes back to a row at the top edge, and selects it. It is the first selected row.
    for (const [options, size] of [[{}, '100%'], [{ around: 'box' }, '100%'], [{}, '200%']] as const) {
      const page = await open(options)
      await page.evaluate((next) => void (document.documentElement.style.fontSize = next), size)
      await page.getByRole('button', { name: 'Select', exact: true }).focus()
      await page.keyboard.press('Enter')
      await page.locator('[data-row="INV-118"] [role="checkbox"]').focus()
      for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+Tab')
      const [, before] = await focus(page)
      await page.keyboard.press('Space')
      await page.waitForSelector(BAR)
      const [space, after] = await focus(page)
      expect(space, `${JSON.stringify(options)} ${size}`).toBeGreaterThanOrEqual(0)
      // In the page, the rows already have the space of a bar with one row.
      if (!('around' in options) && size === '100%') expect(after).toBe(before)
      await page.close()
    }
    // The bar ends at 117 px. It would cover the checkbox, or only the focus ring.
    for (const [options, place, press] of [
      [{}, 118, 'key'],
      [{}, 82, 'checkbox'],
      [{}, 82, 'text'],
      [{ around: 'box' }, 82, 'checkbox'],
      [{ around: 'box' }, 82, 'text'],
    ] as const) {
      const page = await open(options)
      await page.getByRole('button', { name: 'Select', exact: true }).tap()
      const own = page.locator('[data-row="INV-110"] [role="checkbox"]')
      if (press === 'key') {
        await page.locator('[data-row="INV-111"] [role="checkbox"]').focus()
        await page.keyboard.press('Shift+Tab')
        await focus(page)
      }
      await own.evaluate((checkbox, next) => {
        const by = checkbox.getBoundingClientRect().top - next
        ;(document.querySelector('[data-part="around"]') ?? window).scrollBy(0, by)
      }, place)
      const { x, y } = await own.evaluate((checkbox) => checkbox.getBoundingClientRect().toJSON())
      expect(y).toBe(place)
      if (press === 'key') await page.keyboard.press('Space')
      else if (press === 'text') await touch(page, 'INV-110')
      else await page.touchscreen.tap(x + 10, y + 10)
      await page.waitForSelector(BAR)
      expect((await focus(page))[0], `${JSON.stringify(options)} ${press}`).toBeGreaterThanOrEqual(0)
      expect(await page.locator('[data-selected]').getAttribute('data-row')).toBe('INV-110')
      await page.close()
    }
  })

  it('data-table/bulk: the page scrolls to a control only when the bar becomes higher on it, and only when it has a focus ring', async () => {
    for (const [row, place, change, moves] of [
      ['INV-113', 80, 'height', true],
      ['INV-113', -100, 'height', false],
      // The app bar is on the control, and the bar with the count starts below it.
      ['INV-113', 20, 'height', false],
      ['INV-113', 900, 'height', false],
      ['INV-113', 80, 'width', false],
      // After a touch, the checkbox has no ring.
      ['INV-102', 80, 'height', false],
      // The user reads the part of the page below the table. The bar is on the last row, above the window.
      ['INV-124', -1000, 'height', false],
      ['INV-124', -1000, 'width', false],
    ] as const) {
      const page = await open()
      await page.locator('main').evaluate((main) => void (main.style.paddingBottom = '3000px'))
      await selectOne(page)
      if (row !== 'INV-102') await byKeys(page, row)
      // The page first scrolls to the control that gets the focus.
      await focus(page)
      await page.evaluate((next) => scrollBy(0, document.activeElement!.getBoundingClientRect().top - next), place)
      const [space, before] = await focus(page)
      expect([before, space < 0], `${row} ${place}`).toEqual([place, place < 117])
      if (change === 'width') await page.setViewportSize({ width: 391, height: 700 })
      else await page.locator(BAR).evaluate((bar: HTMLElement) => void (bar.style.minHeight = '240px'))
      expect((await focus(page))[1] !== before, `${row} ${place} ${change}`).toBe(moves)
      expect(await page.evaluate(() => document.activeElement!.closest<HTMLElement>('[data-row]')?.dataset.row)).toBe(row)
      await page.close()
    }
  })

  it('data-table/bulk: when the bar becomes higher on a control that is out of the window or out of its box, nothing scrolls. A control that shows a part comes into view', async () => {
    for (const [options, row, place, moves] of [
      // The table is below the window.
      [{}, 'INV-100', 1200, false],
      // The table is above the top edge of its box, which is at 300 px. The box cuts the bar and the control.
      [{ place: 'auto' }, 'INV-124', 250, false],
      // The box cuts the top of the control only.
      [{ place: 'auto' }, 'INV-113', 284, true],
    ] as const) {
      const page = await open(options)
      await page.evaluate(() => {
        document.querySelector('main')!.style.paddingBlock = '2000px'
        document.querySelector('[data-part="box"]')?.insertAdjacentHTML('beforeend', '<div style="height:1600px"></div>')
        window.select(['INV-101'])
      })
      await byKeys(page, row)
      await focus(page)
      const places = () => page.evaluate(() => [scrollY, document.querySelector('[data-part="box"]')?.scrollTop, document.activeElement!.getBoundingClientRect().top])
      await page.evaluate((next) => {
        const box = document.querySelector('[data-part="box"]')
        if (box) scrollBy(0, box.getBoundingClientRect().top - 300)
        ;(box ?? window).scrollBy(0, document.activeElement!.getBoundingClientRect().top - next)
      }, place)
      await focus(page)
      const before = await places()
      expect(before[2]).toBe(place)
      const bar = page.locator(BAR)
      await bar.evaluate((own: HTMLElement) => void (own.style.minHeight = '240px'))
      const [space] = await focus(page)
      if (moves) {
        expect(space, row).toBeGreaterThanOrEqual(0)
        await page.close()
        continue
      }
      expect(await places(), row).toEqual(before)
      // The bar is on the control.
      const over = await bar.evaluate((own) => own.getBoundingClientRect().toJSON())
      expect([over.top < place, over.bottom > place], row).toEqual([true, true])
      await page.close()
    }
  })

  it('data-table/bulk: in a window that becomes narrower, the page does not scroll for a bar that is too high for one picture', async () => {
    for (const [size, from, to] of [['100%', 390, 320], ['150%', 667, 375]] as const) {
      const page = await open({ actions: ['Export selected', 'Archive', 'Delete'] })
      await page.setViewportSize({ width: from, height: 700 })
      await page.evaluate((next) => {
        document.documentElement.style.fontSize = next
        window.select(['INV-110'])
      }, size)
      await byKeys(page, 'INV-110')
      await focus(page)
      // The ring is 1 px below the bar.
      await page.evaluate((bar) => scrollBy(0, document.activeElement!.getBoundingClientRect().top - document.querySelector(bar)!.getBoundingClientRect().bottom - 5), BAR)
      const before = await focus(page)
      await page.setViewportSize({ width: to, height: 700 })
      await page.getByRole('button', { name: 'More actions' }).waitFor()
      expect(await focus(page), size).toEqual(before)
      await page.close()
    }
  })

  it('data-table/focus: the bar does not show on an option of a menu that is above the next row, or on a button that the window cuts', async () => {
    for (const [options, to, isCut] of [
      [{ control: 'option' }, 72, false],
      [{ control: 'wide' }, 72, false],
      // The app takes the pointer from the table, for example while it saves.
      [{ control: 'button', place: 'busy' }, 72, false],
      // The table is wider than the window. The window shows only the last part of the button.
      [{ control: 'button', place: 'over', shell: false }, 20, true],
    ] as const) {
      const page = await open(options)
      await byKeys(page, 'INV-110', '[data-part="own"]')
      await focus(page)
      const right = await page.evaluate(
        ([top, cut]) => {
          const own = document.activeElement!
          const box = own.getBoundingClientRect()
          scrollBy(cut ? box.right - 66 : 0, box.top - top)
          return Math.round(own.getBoundingClientRect().right)
        },
        [to, isCut] as const,
      )
      // Safari can scroll only by full pixels.
      expect([Math.floor((await focus(page))[1]), right === 66], JSON.stringify(options)).toEqual([to, isCut])
      await page.evaluate(() => window.select(['INV-101']))
      expect((await focus(page))[0], JSON.stringify(options)).toBeGreaterThanOrEqual(0)
      await page.close()
    }
  })

  it('data-table/focus: the bar does not show on a checkbox of the app that the user pressed in a cell, when the app then selects this row', async () => {
    const page = await open({ control: 'checkbox' })
    const paid = page.locator('[data-row="INV-110"]').getByRole('checkbox', { name: 'Paid INV-110' })
    const { x, y } = await paid.evaluate((own) => {
      scrollBy(0, own.getBoundingClientRect().top - 82)
      return own.getBoundingClientRect().toJSON() as DOMRect
    })
    await page.touchscreen.tap(x + 10, y + 10)
    await page.evaluate(() => window.select(['INV-110']))
    await page.waitForSelector(BAR)
    expect(await paid.evaluate((element) => element === document.activeElement)).toBe(true)
    expect((await focus(page))[0]).toBeGreaterThanOrEqual(0)
    await page.close()
  })

  it('data-table/focus: when the app selects a row, the page does not scroll to a different checkbox that has the focus and no ring', async () => {
    const page = await open()
    await page.getByRole('button', { name: 'Select', exact: true }).tap()
    // The user presses a checkbox on and off.
    for (const state of ['attached', 'detached'] as const) {
      const { x, y } = await toPlace(page, 'INV-110', 300)
      await page.touchscreen.tap(x + 10, y + 10)
      await page.waitForSelector(BAR, { state })
    }
    await toPlace(page, 'INV-110', 77)
    await page.evaluate(() => window.select(['INV-103']))
    await page.waitForSelector(BAR)
    expect((await focus(page))[1]).toBe(77)
    expect(await page.evaluate(() => document.activeElement!.closest<HTMLElement>('[data-row]')?.dataset.row)).toBe('INV-110')
  })

  it('data-table/long-press: the long press of the browser can come after the selection. It finds the row, and not the bar below the finger', async () => {
    // The places of the count, and of Clear selection.
    for (const x of [60, 390 - 16 - 32]) {
      const page = await open()
      await page.evaluate(() => {
        scrollTo(0, 600)
        window.addEventListener('contextmenu', (event) => {
          document.body.dataset.menu = [(event.target as Element).closest('[data-row]') ? 'row' : 'other', event.defaultPrevented].join(' ')
        })
      })
      // Touch events from the mouse go to the gesture recognizer of Chrome. The protocol gives no answer to them, thus nothing waits for it.
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' })
      const y = (await appBar(page)) + 32
      const mouse = (type: 'mousePressed' | 'mouseReleased') => void cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 }).catch(() => {})
      mouse('mousePressed')
      await page.waitForSelector(BAR)
      await page.waitForSelector('[data-menu]')
      expect(await page.locator('body').getAttribute('data-menu'), String(x)).toBe('row true')
      mouse('mouseReleased')
      await page.waitForSelector('[data-held]', { state: 'detached' })
      expect(await page.evaluate((bar) => [String(getSelection()), document.activeElement!.closest(bar) === null], BAR)).toEqual(['', true])
      expect(await seen(page)).toEqual([true, true])
      expect(await page.locator(BAR).locator('bdi').first().textContent()).toBe('1 selected')
      await page.close()
    }
  })

  it('data-table/long-press: in a frame that the app renders into, the bar takes the pointer again when a pen goes up', async () => {
    const page = await open({ place: 'frame' })
    const frame = page.frames()[1]!
    const pen = (type: 'pointerdown' | 'pointerup') =>
      frame.locator('[data-row="INV-101"]').evaluate((row, name) => void row.dispatchEvent(new PointerEvent(name, { pointerType: 'pen', isPrimary: true, bubbles: true })), type)
    await pen('pointerdown')
    await frame.waitForSelector('[data-held]')
    await pen('pointerup')
    expect(await frame.locator('[data-held]').count()).toBe(0)
    await page.close()
  })

  it('data-table/long-press: immediately after a long press of a pen, Space selects a row, and the click of a script does not', async () => {
    for (const by of ['Space', 'script'] as const) {
      const page = await open()
      const pen = (type: 'pointerdown' | 'pointerup') =>
        page.locator('[data-row="INV-101"]').evaluate((row, name) => void row.dispatchEvent(new PointerEvent(name, { pointerType: 'pen', isPrimary: true, bubbles: true })), type)
      await pen('pointerdown')
      await page.waitForSelector(BAR)
      const other = page.locator('[data-row="INV-103"] [role="checkbox"]')
      await other.focus()
      if (by === 'Space') {
        await pen('pointerup')
        await page.keyboard.press('Space')
      } else
        // Some buttons make their own click after a long touch.
        await other.evaluate((checkbox: HTMLElement) => {
          document.querySelector('[data-row="INV-101"]')!.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'pen', isPrimary: true, bubbles: true }))
          checkbox.click()
        })
      await focus(page)
      expect(await other.getAttribute('aria-checked'), by).toBe(String(by === 'Space'))
      await page.close()
    }
  })

  it('data-table/long-press: the finger that selects a row does not press the bar that shows below it, and the next touch selects a row', async () => {
    for (const options of [{}, { bar: 'none' }] as const) {
      const page = await open(options)
      await page.evaluate(() => scrollTo(0, 600))
      const cdp = await page.context().newCDPSession(page)
      // Clear selection comes at this place.
      const point = { x: 390 - 16 - 32, y: ('bar' in options ? 0 : await appBar(page)) + 32 }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
      await page.waitForSelector(BAR)
      const below = () => page.evaluate(({ x, y }) => (document.elementFromPoint(x, y)?.closest('[data-part="bulk-bar"] button') ? 'bar' : 'row'), point)
      expect(await below()).toBe('row')
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      expect(await below()).toBe('bar')
      await touch(page, 'INV-114')
      await page.waitForSelector('[data-row="INV-114"][data-selected]')
      const count = () => page.locator(BAR).locator('bdi').first().textContent()
      expect(await count(), JSON.stringify(options)).toBe('2 selected')
      // The finger can also scroll the page after it selects a row.
      await page.getByRole('button', { name: 'Clear selection' }).tap()
      const messages: string[] = []
      page.on('console', (message) => messages.push(message.text()))
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 500 }] })
      await page.waitForSelector(BAR)
      const from = await page.evaluate(() => scrollY)
      for (const y of [480, 440, 400, 360]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await focus(page)
      expect([(await page.evaluate(() => scrollY)) > from + 50, await count(), messages]).toEqual([true, '1 selected', []])
      await page.close()
    }
  })

  it('data-table/long-press: after the release of a pen, no listener of the press stays on the window', async () => {
    const page = await open()
    const cdp = await page.context().newCDPSession(page)
    const { result } = await cdp.send('Runtime.evaluate', { expression: 'window' })
    const count = async () => (await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId! })).listeners.filter(({ type }) => type.startsWith('pointer')).length
    const { x, y } = await page.getByText('INV-101', { exact: true }).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect)
    const pen = (type: 'mousePressed' | 'mouseReleased') =>
      cdp.send('Input.dispatchMouseEvent', { type, x: x + 4, y: y + 4, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' })
    const before = await count()
    await pen('mousePressed')
    await page.waitForSelector(BAR)
    expect(await count()).toBeGreaterThan(before)
    await pen('mouseReleased')
    await focus(page)
    // The bar listens to the focus, and not to a pointer.
    expect(await count()).toBe(before)
    await page.close()
  })

  it('data-table/focus: on a phone, a control that gets the focus is not under the app bar or the bar with the count', async () => {
    // With a text of 200 percent, the label of the action goes to more lines.
    for (const [options, size] of [[{}, '100%'], [{ bar: 'high' }, '100%'], [{ around: 'box' }, '100%'], [{ around: 'body' }, '100%'], [{}, '200%']] as const) {
      const page = await open(options)
      await selectOne(page)
      await page.evaluate((next) => void (document.documentElement.style.fontSize = next), size)
      await page.locator('[data-row="INV-116"] [role="checkbox"]').focus()
      for (let i = 115; i > 103; i--) {
        await page.keyboard.press('Shift+Tab')
        const [row, space] = await page.evaluate((bar) => {
          const own = document.activeElement as HTMLElement
          return [own.closest<HTMLElement>('[data-row]')?.dataset.row, own.getBoundingClientRect().top - 4 - document.querySelector(bar)!.getBoundingClientRect().bottom]
        }, BAR)
        expect(row).toBe(`INV-${i}`)
        expect(space, `${row} ${JSON.stringify(options)} ${size}`).toBeGreaterThanOrEqual(0)
      }
      await page.close()
    }
  })
})
