// @vitest-environment node
// The browser test of the motion of the App shell in a real Chrome: a change of the page with changePage, or with React. Each test stops the
// motion at its start, and reads the pictures and their animations. Each test name starts with the id of a clause of
// ir/contracts/app-shell.json, or of ir/contracts/tab-bar.json.
import type { Page } from 'playwright-core'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { AppShell } from '@monorithm/react/components/app-shell'
import { type Client, openClient } from './bundle'

/** The state of the sample. A test gives it as data. */
interface State {
  current?: string
  detail?: boolean
  /** The page that shows in the content. With the same destination, only the content is different. */
  page?: string
  /** A page with no shell. */
  signIn?: boolean
  /** Each destination has a shell of its own. hidden: the shell of the other destination stays in the document. */
  shells?: 'one' | 'hidden'
  /** true: a dialog is open. false: it closes with its motion. With no value, the app removes it at once. */
  dialog?: boolean
  /** An overlay that has the button Go: it closes the overlay, and it changes the page. */
  overlay?: 'menu' | 'popover' | 'sheet' | 'dialog'
  /** The overlay is a part of the page: it goes away with the old content. */
  inPage?: boolean
  /** A tooltip that shows. */
  tip?: boolean
  /** The names of the photos in the content. */
  photos?: string[]
  /** A part of the app that is above the shell. */
  banner?: boolean
  /**
   * A fixed part of the app that is above the content: a button with a name for the motion, or a modal dialog of a different library. The
   * dialog tells that it is modal, or it hides the shell from assistive technology.
   */
  fixed?: 'button' | 'dialog' | 'hiding dialog'
  /** The shell and an element around it have a name for a motion of the app. */
  around?: boolean
  motion?: string
}
interface Shown {
  /** The animation of each picture, for example "old page 90ms ease-in hide". */
  moves: string[]
  /** The edges where the pictures end, from the top and from the bottom. */
  cut: number[]
}
declare global {
  interface Window {
    setState: (state: State) => void
    change: (state: State, how?: 'react' | 'app') => Promise<Shown>
    changePage: (change: () => unknown, page?: Document) => void
    toast: () => void
    pressed: string[]
    /** The change of the button Go. */
    went: Promise<Shown>
    moves: Animation[]
    /** The opacity of the picture of the old content at the start of the last motion. With no picture, it is 0. */
    oldAtStart: string
    oldOpacity: () => string
    /** The last view transition, in a browser that does not tell which one runs. */
    last?: ViewTransition
  }
}

const sample = `
import { Activity, addTransitionType, startTransition, StrictMode, useState, ViewTransition } from 'react'
import { createPortal } from 'react-dom'
import { AppBar } from '@monorithm/react/components/app-bar'
import { AppShell, changePage } from '@monorithm/react/components/app-shell'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Button } from '@monorithm/react/components/button'
import { Dialog } from '@monorithm/react/components/dialog'
import { ImageFrame } from '@monorithm/react/components/image-frame'
import { Menu } from '@monorithm/react/components/menu'
import { Popover } from '@monorithm/react/components/popover'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { Tooltip } from '@monorithm/react/components/tooltip'
import { IconBox } from '@monorithm/react/icons'
import { PageChange, ReactPageChange } from '../samples/page-change'

const at = (value) => ({ value, label: value, icon: <IconBox />, href: '#' + value })
const groups = [{ destinations: [at('home'), at('orders'), at('products')] }]
window.pressed = []
window.moves = []
window.changePage = changePage
window.oldOpacity = () => {
  const old = getComputedStyle(document.documentElement, '::view-transition-old(mono-app-shell-page)')
  return old.height === 'auto' ? '0' : old.opacity
}

function Overlay({ kind, inPage }) {
  const [open, setOpen] = useState(false)
  const go = () => {
    setOpen(false)
    window.went = window.change({ overlay: kind, inPage, current: 'orders' })
  }
  if (kind === 'menu') return <Menu label="Open" items={[{ label: 'Go', onSelect: go }]} />
  const common = { title: 'The page', trigger: <Button>Open</Button>, open, onOpenChange: setOpen }
  if (kind === 'dialog') return <Dialog {...common} confirmLabel="Go" cancelLabel="Stay" onConfirm={go} />
  const Surface = kind === 'sheet' ? BottomSheet : Popover
  return <Surface {...common}><Button onClick={go}>Go</Button></Surface>
}
function Content({ page, photos, children }) {
  return (
    <div>
      <h1>{page}</h1>
      {children}
      {photos.map((name) => <div key={name} style={{ width: 80 }}><ImageFrame alt={name} ratio="square" transitionName={name} src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=" /></div>)}
      <p>The page {page}</p>
      <ul>{Array.from({ length: 30 }, (_, i) => <li key={i} style={{ height: 40 }}>Row {i}</li>)}</ul>
    </div>
  )
}
function Toasts() {
  const toast = useToast()
  window.toast = () => void toast.add({ title: 'The order is sent' })
  return null
}
const Shell = ({ current, page, detail, photos, overlay, inPage, around }) => (
  <ViewTransition default={{ 'mono-page': 'auto', default: 'none' }}>
    <AppShell
      style={around ? { viewTransitionName: 'shell' } : undefined}
      label="Main"
      groups={groups}
      current={current}
      detail={detail}
      onSelect={(value, event) => { event.preventDefault(); window.pressed.push(value) }}
      header={<AppBar end={<button type="button" onClick={() => window.pressed.push('search')} style={{ viewTransitionName: 'search' }}>Search</button>}>{current}</AppBar>}
      phoneHeader={<AppBar variant="primary" title={current} />}
    >
      <Content key={page} page={page} photos={photos}>
        {overlay && inPage ? <Overlay kind={overlay} inPage /> : null}
      </Content>
    </AppShell>
  </ViewTransition>
)
function Sample({ first = {} }) {
  const [{ current = 'home', page = current, detail = false, signIn, shells, dialog, overlay, inPage, tip, photos = [], banner, fixed, around, motion }, set] = useState(first)
  window.setState = (next) => flushSync(() => set(next))
  // The test stops each animation of the pictures at its start.
  window.change = async (next, how) => {
    const previous = document.activeViewTransition
    window.last = undefined
    if (how === 'react') {
      // React waits for the end of the last motion.
      for (const move of window.moves) move.cancel()
      await previous?.finished
      startTransition(() => {
        addTransitionType('mono-page')
        set(next)
      })
    }
    // A view transition of the app, for example for a card.
    else if (how === 'app') document.startViewTransition(() => window.setState(next))
    else changePage(() => set(next))
    const started = () => document.activeViewTransition ?? window.last
    while (!started() || started() === previous) await new Promise((resolve) => setTimeout(resolve))
    await started().ready
    window.oldAtStart = window.oldOpacity()
    // The shell measures the edges at the same time.
    await new Promise((resolve) => setTimeout(resolve))
    const moves = document.getAnimations().filter((move) => move.effect.pseudoElement?.startsWith('::view-transition') && move.effect.getTiming().duration)
    for (const move of moves) {
      move.pause()
      move.currentTime = 0
    }
    window.moves = moves
    const curves = { 'cubic-bezier(0.4, 0, 1, 1)': 'ease-in', 'cubic-bezier(0.3, 0.7, 0.2, 1)': 'ease-out', 'cubic-bezier(0.25, 0.1, 0.25, 1)': 'ease', 'steps(1)': 'step' }
    return {
      moves: moves
        // Safari also has the animation of a picture that is not there. It has no height.
        .filter(({ animationName, effect }) => !animationName.includes('plus-lighter') && getComputedStyle(document.documentElement, effect.pseudoElement).height !== 'auto')
        .map(({ animationName, effect }) => {
          const { delay, duration } = effect.getTiming()
          const curve = effect.getKeyframes()[0].easing
          return [
            effect.pseudoElement.replace(/^::view-transition-(\\w+)\\((.*?)(-\\d+)?\\)$/, '$1 $2'),
            duration + 'ms',
            curves[curve] ?? curve,
            delay ? 'after ' + delay + 'ms' : '',
            animationName.replace(/^-ua-view-transition-(group-anim-.*)?/, ''),
          ].filter(Boolean).join(' ').replaceAll('mono-app-shell-', '')
        })
        .sort(),
      cut: (/inset\\((.*?)\\)/.exec(getComputedStyle(document.documentElement, '::view-transition').clipPath)?.[1] ?? '').split(' ').filter((_, i) => i !== 1).map((edge) => Number.parseFloat(edge)),
    }
  }
  const shell = { detail, photos, overlay, inPage, around }
  if (signIn) return <h1>Sign in</h1>
  return (
    <div data-motion={motion}>
      {banner ? <p style={{ height: 30, margin: 0 }}>A message of the app</p> : null}
      <div style={around ? { viewTransitionName: 'around' } : undefined} aria-hidden={fixed === 'hiding dialog' || undefined}>
        {shells === 'hidden'
          ? ['home', 'orders'].map((value) => <Activity key={value} mode={value === current ? 'visible' : 'hidden'}><Shell {...shell} current={value} page={value} /></Activity>)
          : <Shell key={shells ? current : 'one'} {...shell} current={current} page={page} />}
      </div>
      {fixed === 'button' ? <button type="button" style={{ position: 'fixed', zIndex: 1, insetInlineEnd: 20, bottom: 80, viewTransitionName: 'chat' }}>Chat</button> : null}
      {fixed?.endsWith('dialog') ? <div role="dialog" aria-modal={fixed === 'dialog' || undefined} aria-label="Filter" style={{ position: 'fixed', zIndex: 1000, inset: 100 }}>A dialog</div> : null}
      {overlay && !inPage ? <Overlay kind={overlay} /> : null}
      {tip ? <Tooltip label="A short fact" defaultOpen><Button>Fact</Button></Tooltip> : null}
      {dialog === undefined ? null : <Dialog title="Delete the order?" confirmLabel="Delete order" cancelLabel="Keep order" open={dialog} />}
      <Toasts />
    </div>
  )
}
/** The shell is in a frame, thus in a document of a different window. */
function Frame() {
  const [frame, setFrame] = useState(null)
  const [page, setPage] = useState('home')
  window.setState = ({ current }) => setPage(current)
  return (
    <iframe title="A frame" style={{ width: 1000, height: 600 }} ref={(element) => {
      if (!element || frame) return
      for (const style of document.head.querySelectorAll('style')) element.contentDocument.head.append(style.cloneNode(true))
      setFrame(element)
    }}>
      {frame ? createPortal(<Shell current={page} page={page} photos={[]} />, frame.contentDocument.body) : null}
    </iframe>
  )
}
/** A large page. Its list and its rows have the attributes that the browser examines, as in a table. */
const Large = () => (
  <AppShell label="Main" groups={groups} current="home">
    <ul id="rows">{Array.from({ length: 4000 }, (_, i) => <li key={i} data-part="row"><span data-part="cell">Row</span><b>{i}</b></li>)}</ul>
  </AppShell>
)
const cells = {
  root: <StrictMode><ToastProvider><Sample /></ToastProvider></StrictMode>,
  first: <ToastProvider><Sample first={{ signIn: true }} /></ToastProvider>,
  frame: <Frame />,
  large: <Large />,
  readme: <PageChange />,
  readmeReact: <ReactPageChange />,
}
`
let client: Client
beforeAll(async () => {
  client = await openClient({ root: '', first: '', frame: '', large: '', readme: '', readmeReact: '' }, sample, '<style>body{margin:0}</style>')
}, 60_000)
afterAll(async () => {
  await client?.browser.close()
})

type Open = (options?: { width?: number; state?: State; reducedMotion?: 'reduce'; cell?: string; old?: boolean }) => Promise<Page>
const it = test.extend<{ open: Open }>({
  open: async ({}, use) => {
    const pages: Page[] = []
    await use(async ({ width = 1100, state = {}, cell = 'root', old = false, ...options } = {}) => {
      const page = await client.open({ width, height: 700, only: [cell], ...options })
      pages.push(page)
      if (cell === 'root') await page.evaluate((next) => window.setState(next), state)
      // An older browser knows the types, but it does not tell which view transition runs.
      if (old)
        await page.evaluate(() => {
          Reflect.deleteProperty(Document.prototype, 'activeViewTransition')
          const start = document.startViewTransition.bind(document)
          document.startViewTransition = (change) => (window.last = start(change))
        })
      return page
    })
    for (const page of pages) await page.close()
  },
})
const change = (page: Page, state: State, how?: 'react' | 'app') => page.evaluate(([next, by]) => window.change(next, by), [state, how] as const)
/** The number of the animations of the pictures. Safari also has the animation of a picture that is not there. It has no height. */
const left = (page: Page) =>
  page.evaluate(() => {
    const parts = document.getAnimations().map((move) => (move.effect as KeyframeEffect).pseudoElement)
    return parts.filter((part) => part?.startsWith('::view') && getComputedStyle(document.documentElement, part).height !== 'auto').length
  })
/** The errors of the page and of its console. */
function errorsOf(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  return errors
}
/** The title of the page, and what the motion adds to the document: its style sheet, and the name of the content. */
const marks = (page: Page) =>
  page.evaluate(() => [document.querySelector('main h1')?.textContent, document.adoptedStyleSheets.length, getComputedStyle(document.querySelector('main') as Element).viewTransitionName])
const NONE = [0, 'none']

/** A fade through: the old content goes out, then the new content comes in. The group stays at the old place until the old content is out. */
const FADE_THROUGH = ['group page 90ms step', 'new page 210ms ease-out after 90ms enter', 'old page 90ms ease-in hide']
const CROSS_FADE = ['new page 150ms ease show', 'old page 150ms ease hide']

describe('app-shell motion', () => {
  it('app-shell/page-motion: a different destination and a different page of a destination come with a fade through', async ({ open }) => {
    const page = await open()
    // The bars have no picture. The new content comes from 8 px below its place.
    expect((await change(page, { current: 'orders' })).moves).toEqual(FADE_THROUGH)
    expect(await page.evaluate(() => window.moves.map((move) => (move as CSSAnimation).animationName === 'mono-app-shell-enter' && (move.effect as KeyframeEffect).getKeyframes().map(({ opacity, transform }) => [opacity, transform])).find(Boolean))).toEqual([
      ['0', 'translateY(8px)'],
      ['1', 'none'],
    ])
    expect((await change(page, { current: 'orders', page: 'details' })).moves).toEqual(FADE_THROUGH)
  })

  it('app-shell/page-motion: also with a shell in each page, and to a page with no shell', async ({ open }) => {
    const page = await open({ state: { shells: 'one' } })
    expect((await change(page, { shells: 'one', current: 'orders' })).moves).toEqual(FADE_THROUGH)
    expect((await change(page, { signIn: true })).moves).toEqual(FADE_THROUGH)
    expect((await change(page, { shells: 'one' })).moves).toEqual(FADE_THROUGH)
  })

  it('app-shell/page-motion: the first change of an app has the motion, also from a page with no shell', async ({ open }) => {
    const page = await open({ cell: 'first' })
    expect((await change(page, { current: 'orders' })).moves).toEqual(FADE_THROUGH)
  })

  it('app-shell/page-motion: a shell in a frame has the motion', async ({ open }) => {
    const page = await open({ cell: 'frame' })
    const errors = errorsOf(page)
    await page.frameLocator('iframe').locator('main h1').waitFor()
    const seen = await page.evaluate(async () => {
      const inner = document.querySelector('iframe')?.contentDocument as Document
      window.changePage(() => window.setState({ current: 'orders' }), inner)
      const motion = inner.activeViewTransition
      await motion?.ready
      const moves = inner.getAnimations().map((move) => (move as CSSAnimation).animationName)
      await motion?.finished
      return [moves.filter((name) => name?.startsWith('mono-')).sort(), inner.querySelector('main h1')?.textContent, inner.adoptedStyleSheets.length]
    })
    expect([seen, errors]).toEqual([[['mono-app-shell-enter', 'mono-app-shell-hide'], 'orders', 0], []])
  })

  it('app-shell/page-motion: the full change is made before the browser makes the picture of the new page', async ({ open }) => {
    const page = await open()
    const title = await page.evaluate(async () => {
      void window.change({ current: 'orders' })
      await document.activeViewTransition?.updateCallbackDone
      return document.querySelector('main h1')?.textContent
    })
    expect(title).toBe('orders')
  })

  it('app-shell/page-motion: the motion does not wait for data', async ({ open }) => {
    const page = await open()
    const seen = await page.evaluate(async () => {
      const title = () => document.querySelector('main h1')?.textContent
      const late = (time: number) => new Promise((resolve) => setTimeout(resolve, time, 'late'))
      let load = (_: unknown) => {}
      const data = new Promise((resolve) => (load = resolve))
      window.changePage(async () => {
        await data
        window.setState({ current: 'orders' })
      })
      const end = await Promise.race([document.activeViewTransition?.finished.then(title), late(2000)])
      load('')
      await late(0)
      return [end, title()]
    })
    expect(seen).toEqual(['home', 'orders'])
  })

  it('app-shell/page-motion: the old content stays out when the new content comes during the motion', async ({ open }) => {
    const page = await open({ width: 390 })
    await change(page, {})
    const old = await page.evaluate(() => {
      for (const move of window.moves) move.currentTime = 200
      const before = window.oldOpacity()
      window.setState({ current: 'orders' })
      return [before, window.oldOpacity()]
    })
    expect(old).toEqual(['0', '0'])
  })

  it('app-shell/page-motion: in a browser that does not tell which change runs, the page also changes with the motion', async ({ open }) => {
    const page = await open({ width: 390, old: true })
    const errors = errorsOf(page)
    const end = async () => {
      expect(await left(page)).toBeGreaterThan(1)
      await page.keyboard.press('Shift')
      expect(await page.evaluate(() => window.last?.finished.then(() => document.adoptedStyleSheets.length))).toBe(0)
    }
    expect((await change(page, { current: 'orders' })).moves).toEqual(CROSS_FADE)
    await end()
    expect(await marks(page)).toEqual(['orders', ...NONE])
    expect((await change(page, { current: 'products' }, 'react')).moves).toEqual(FADE_THROUGH)
    await end()
    expect(await marks(page)).toEqual(['products', ...NONE])
    expect((await change(page, { signIn: true })).moves).toEqual(FADE_THROUGH)
    await end()
    expect(errors).toEqual([])
  })

  it('app-shell/page-motion: the old content goes out at its place, and the new content comes in at its place', async ({ open }) => {
    const page = await open()
    const places = await page.evaluate(async () => {
      scrollTo(0, 300)
      // The new page opens at its top.
      window.changePage(() => {
        window.setState({ current: 'orders' })
        scrollTo(0, 0)
      })
      await document.activeViewTransition?.ready
      const moves = document.getAnimations()
      for (const move of moves) move.pause()
      return [0, 89, 91, 299].map((time) => {
        for (const move of moves) move.currentTime = time
        return new DOMMatrix(getComputedStyle(document.documentElement, '::view-transition-group(mono-app-shell-page)').transform).f
      })
    })
    expect(places).toEqual([56 - 300, 56 - 300, 56, 56])
  })

  it('app-shell/page-motion: a photo that is on only one of the two pages goes out and comes in with its page', async ({ open }) => {
    const page = await open({ state: { photos: ['bag', 'hat'] } })
    const { moves } = await change(page, { current: 'orders', photos: ['bag', 'shoe'] })
    expect(moves.filter((move) => !move.includes('mono-bag'))).toEqual([
      FADE_THROUGH[0],
      'new mono-shoe 210ms ease-out after 90ms enter',
      FADE_THROUGH[1],
      'old mono-hat 90ms ease-in hide',
      FADE_THROUGH[2],
    ])
    // The photo on the two pages moves from its old place to its new place (image-frame/shared-element).
    expect(moves.filter((move) => move.includes('mono-bag')).map((move) => move.split(' ').slice(0, 3).join(' '))).toEqual(['group mono-bag 360ms', 'new mono-bag 360ms', 'old mono-bag 360ms'])
  })

  it('app-shell/page-motion: React can also make the change, and the full page has the motion', async ({ open }) => {
    const page = await open()
    const errors = errorsOf(page)
    for (const next of [{ current: 'orders' }, { current: 'orders', page: 'details' }]) {
      expect(await change(page, next, 'react')).toEqual({ moves: FADE_THROUGH, cut: [56, 0] })
      // React gives no size to the box of the pictures when it thinks that only a part of the page changes.
      expect(await page.evaluate(() => getComputedStyle(document.documentElement, '::view-transition').height)).toBe('700px')
    }
    expect(errors).toEqual([])
  })

  it.for(['readme', 'readmeReact'])('app-shell/page-motion: the example of the README changes the page with the motion (%s)', async (example) => {
    const page = await client.open({ width: 1100, height: 700, only: [example] })
    const errors = errorsOf(page)
    const names = async (press: () => Promise<void>) => {
      await page.evaluate(() => {
        // The pictures of the next motion.
        const start = document.startViewTransition.bind(document)
        window.went = new Promise((resolve) => {
          document.startViewTransition = (change) => {
            const motion = start(change)
            motion.ready.then(() => resolve({ moves: document.getAnimations().map((move) => (move as CSSAnimation).animationName), cut: [] }))
            return motion
          }
        })
      })
      await press()
      return page.evaluate(() => window.went.then(({ moves }) => moves.filter((name) => name?.startsWith('mono-')).sort()))
    }
    const open = example === 'readme' ? page.getByRole('link', { name: 'orders' }) : page.getByRole('button', { name: 'Open the orders' })
    expect(await names(() => open.click())).toEqual(['mono-app-shell-enter', 'mono-app-shell-hide'])
    await page.waitForFunction(() => !document.activeViewTransition)
    expect(await page.locator('main h1').textContent()).toBe('orders')
    if (example === 'readmeReact') {
      // A different transition of React has no motion.
      await page.getByRole('button', { name: 'Go back' }).click()
      await page.locator('main h1', { hasText: 'home' }).waitFor()
      expect(await page.evaluate(() => document.activeViewTransition)).toBe(null)
    }
    expect(errors).toEqual([])
    await page.close()
  })

  it('app-shell/page-motion: a change with no mark is immediate, and nothing stays after a motion', async ({ open }) => {
    const page = await open({ width: 390 })
    await page.evaluate(() => window.setState({ current: 'orders' }))
    expect([await marks(page), await left(page)]).toEqual([['orders', ...NONE], 0])
    await change(page, { current: 'products' })
    expect([await marks(page), await left(page)]).toEqual([['products', 1, 'mono-app-shell-page-1'], 2])
    await page.evaluate(async () => {
      const change = document.activeViewTransition
      for (const move of window.moves) move.finish()
      await change?.finished
    })
    expect([await marks(page), await left(page)]).toEqual([['products', ...NONE], 0])
  })

  it('app-shell/page-motion: a second change during the motion, and a change that ends late, do not stop the next motion', async ({ open }) => {
    const page = await open({ width: 390 })
    const errors = errorsOf(page)
    await page.evaluate(async () => {
      // The change of a router waits for data. The user selects two other pages before the data is there.
      const first = document.startViewTransition({
        types: ['mono-page'],
        update: async () => {
          window.setState({ current: 'orders' })
          await new Promise((resolve) => setTimeout(resolve, 200))
        },
      })
      await new Promise((resolve) => setTimeout(resolve, 60))
      window.changePage(() => window.setState({ current: 'orders' }))
      await window.change({ current: 'products' })
      await first.finished
    })
    expect([await marks(page), await left(page)]).toEqual([['products', 1, 'mono-app-shell-page-1'], 2])
    expect(await page.evaluate(() => window.moves.map((move) => (move as CSSAnimation).animationName))).toEqual(expect.arrayContaining(['mono-app-shell-hide', 'mono-app-shell-show']))
    expect(errors).toEqual([])
  })

  it('tab-bar/motion: a different destination of the tab bar comes with a cross-fade, and each other page with a fade through', async ({ open }) => {
    for (const shells of [undefined, 'one'] as const) {
      const page = await open({ width: 390, state: { shells } })
      expect((await change(page, { shells, current: 'orders' })).moves).toEqual(CROSS_FADE)
      expect((await change(page, { shells, current: 'orders', page: 'more' })).moves).toEqual(FADE_THROUGH)
      expect((await change(page, { shells, current: 'orders', page: 'order', detail: true })).moves).toEqual(FADE_THROUGH)
      expect((await change(page, { shells, current: 'orders' })).moves).toEqual(FADE_THROUGH)
      // The sign-in page has no tab bar.
      expect((await change(page, { signIn: true })).moves).toEqual(FADE_THROUGH)
      expect((await change(page, { shells, current: 'home' })).moves).toEqual(FADE_THROUGH)
    }
  })

  it.for(['orders', 'products', 'home'])('tab-bar/motion: two changes at the same time also come with the cross-fade (orders, then %s)', async (current, { open }) => {
    const page = await open({ width: 390 })
    const { moves } = await page.evaluate((second) => {
      window.changePage(() => window.setState({ current: 'orders' }))
      return window.change({ current: second })
    }, current)
    expect(moves).toEqual(expect.arrayContaining(CROSS_FADE))
    expect(await page.locator('main h1').textContent()).toBe(current)
  })

  it('tab-bar/motion: a photo that is on only one of the two pages has the cross-fade of its page, and it does not slide', async ({ open }) => {
    for (const reducedMotion of [undefined, 'reduce'] as const) {
      const page = await open({ width: 390, state: { photos: ['hat'] }, reducedMotion })
      const { moves } = await change(page, { current: 'orders', photos: ['shoe'] })
      expect(moves).toEqual(['new mono-shoe 150ms ease show', CROSS_FADE[0], 'old mono-hat 150ms ease hide', CROSS_FADE[1]])
    }
  })

  it('app-shell/page-motion-input: a press on a bar operates, and each press and each key ends the motion', async ({ open }) => {
    const page = await open()
    const errors = errorsOf(page)
    for (const [next, press] of [
      [{ current: 'orders' }, () => page.getByRole('button', { name: 'Search' }).click()],
      [{ current: 'products' }, () => page.getByRole('link', { name: 'home' }).first().click()],
      [{ current: 'home' }, () => page.locator('main').click({ position: { x: 300, y: 300 }, force: true })],
      [{ current: 'orders' }, () => page.keyboard.press('Shift')],
      // The next page has no shell.
      [{ signIn: true }, () => page.keyboard.press('Shift')],
      [{ current: 'orders' }, () => page.mouse.click(600, 300)],
    ] as const) {
      await change(page, next)
      expect(await left(page)).toBeGreaterThan(1)
      await press()
      await expect.poll(() => left(page)).toBe(0)
    }
    expect([await page.evaluate(() => window.pressed), errors]).toEqual([['search', 'home'], []])
  })

  it('app-shell/page-motion-cover: the pictures end at the bars, and no part of a bar has a picture', async ({ open }) => {
    const page = await open()
    // "Search" in the app bar has a name of the app. The list of the pictures does not have it.
    expect(await change(page, { current: 'orders' })).toEqual({ moves: FADE_THROUGH, cut: [56, 0] })
    // A part of the app is above the shell: the app bar is lower.
    expect((await change(page, { banner: true })).cut).toEqual([86, 0])
    const phone = await open({ width: 390 })
    const bar = async (part: string) => (await phone.locator(`[data-mono="app-shell"] > [data-part="${part}"]`).boundingBox())?.height
    expect((await change(phone, { current: 'orders' })).cut).toEqual([await bar('phone-header'), await bar('tab-bar')])
    expect((await change(phone, { detail: true })).cut).toEqual([await bar('phone-header'), 0])
    // The document also has the shell of the old page, and it does not show.
    const two = await open({ state: { shells: 'hidden' } })
    expect(await change(two, { shells: 'hidden', current: 'orders' })).toEqual({ moves: FADE_THROUGH, cut: [56, 0] })
  })

  it.for(['changePage', 'react'] as const)('app-shell/page-motion-cover: the bars show when the shell or an element around it has a name for a motion of the app (%s)', async (how, { open }) => {
    const page = await open({ state: { around: true } })
    expect(await change(page, { around: true, current: 'orders' }, how === 'react' ? how : undefined)).toEqual({ moves: FADE_THROUGH, cut: [56, 0] })
  })

  it.for(['changePage', 'react'] as const)('app-shell/page-motion-cover: while an overlay shows, the content has no picture (%s)', async (how, { open }) => {
    const page = await open({ state: { dialog: true } })
    const go = async (state: State) => (await change(page, state, how === 'react' ? how : undefined)).moves
    const title = () => page.locator('main h1').textContent()
    // The dialog stays, or it closes with its motion.
    expect(await go({ dialog: true, current: 'orders' })).toEqual([])
    expect(await title()).toBe('orders')
    expect(await go({ dialog: false, current: 'home' })).toEqual([])
    // The dialog opens in the change. The picture of the old content does not show above it.
    await page.evaluate(() => window.setState({}))
    expect(await go({ dialog: true, current: 'orders' })).toEqual([])
    expect([await page.evaluate(() => window.oldAtStart), await title()]).toEqual(['0', 'orders'])
    // The app removes the dialog. The new content shows at once.
    expect(await go({ current: 'home' })).toEqual([])
    expect(await page.evaluate(() => window.oldAtStart)).toBe('0')
    // A modal dialog of a different library.
    for (const fixed of ['dialog', 'hiding dialog'] as const) {
      await page.evaluate((part) => window.setState({ fixed: part }), fixed)
      expect(await go({ fixed, current: 'orders' })).toEqual([])
    }
    // A popover of the browser.
    await page.evaluate(() => {
      window.setState({})
      const message = document.body.appendChild(document.createElement('p'))
      message.popover = 'manual'
      message.showPopover()
    })
    expect(await go({ current: 'orders' })).toEqual([])
  })

  it.for(['text', 'element', 'kept content', 'dialog'] as const)('app-shell/page-motion-cover: also when a router changes the page with no render of the shell (%s)', async (kind, { open }) => {
    for (const dialog of [true, undefined]) {
      const page = await open({ state: { dialog } })
      const pictures = await page.evaluate(async (part) => {
        const title = document.querySelector('main h1') as HTMLElement
        const update = () => {
          if (part === 'text') (title.firstChild as Text).data = 'details'
          else if (part === 'element') title.replaceChildren('details')
          // The router keeps the old content in the document, and it only hides it.
          else if (part === 'kept content') title.style.display = 'none'
          // The next page is a dialog above the same content.
          else document.body.appendChild(document.createElement('div')).ariaModal = 'true'
        }
        await document.startViewTransition({ types: ['mono-page'], update: () => void update() }).ready
        return ['mono-app-shell-page', 'search'].filter((name) => getComputedStyle(document.documentElement, `::view-transition-new(${name})`).height !== 'auto')
      }, kind)
      // No picture is above the dialog. "Search" in the app bar has a name of the app, and it stays in the bar.
      expect({ dialog, pictures }).toEqual({ dialog, pictures: dialog || kind === 'dialog' ? [] : ['mono-app-shell-page'] })
    }
  })

  it('app-shell/page-motion-cover: a router marks a change that changes nothing, and the page does not stay above an open dialog', async ({ open }) => {
    for (const dialog of [undefined, true]) {
      const page = await open({ state: { dialog } })
      const time = await page.evaluate(async () => {
        const { ready, finished } = document.startViewTransition({ types: ['mono-page'], update: () => {} })
        await ready
        const start = performance.now()
        await finished
        return performance.now() - start
      })
      // The usual time is 300 ms. With the dialog, the pictures go away after one or two frames.
      if (dialog) expect(time).toBeLessThan(200)
      else expect(time).toBeGreaterThan(250)
    }
  })

  it('app-shell/page-motion-own: a style sheet list that the app copies during a motion, and gives back later, has no rules of the motion', async ({ open }) => {
    const page = await open()
    const count = await page.evaluate(async () => {
      const change = document.startViewTransition({ types: ['mono-page'], update: () => void document.body.appendChild(document.createElement('p')) })
      await change.ready
      const old = [...document.adoptedStyleSheets]
      const during = old.map((sheet) => sheet.cssRules.length)
      await change.finished
      document.adoptedStyleSheets = old
      return [during.length, Number(during[0]) > 0, old.map((sheet) => sheet.cssRules.length)]
    })
    expect(count).toEqual([1, true, [0]])
  })

  it('app-shell/page-motion-cover: an overlay that opens during the motion ends it', async ({ open }) => {
    for (const next of [{ dialog: true }, { fixed: 'dialog' }, { fixed: 'hiding dialog' }] as const) {
      const page = await open()
      await change(page, { current: 'orders' })
      expect(await left(page)).toBe(3)
      const old = await page.evaluate((state) => {
        const before = window.oldOpacity()
        window.setState({ current: 'orders', ...state })
        return [before, window.oldOpacity()]
      }, next)
      // The picture of the old content does not show above the overlay, also not for one frame.
      expect(old).toEqual(['1', '0'])
      await page.waitForFunction(() => !document.activeViewTransition)
      expect(await page.getByRole('fixed' in next ? 'dialog' : 'alertdialog').isVisible()).toBe(true)
    }
  })

  it.for([1100, 390])('app-shell/page-motion-cover: a page that a control of an overlay opens shows below the overlay that closes, at %i px', async (width, { open }) => {
    for (const overlay of ['menu', 'popover', 'sheet', 'dialog'] as const)
      for (const inPage of [false, true]) {
        const page = await open({ width, state: { overlay, inPage } })
        await page.getByRole('button', { name: 'Open' }).click()
        // A press during the entrance removes the overlay in a shorter time.
        await page.waitForFunction(() => document.querySelector('[data-base-ui-portal] [data-open]') && !document.getAnimations().length)
        await page.getByRole(overlay === 'menu' && width === 1100 ? 'menuitem' : 'button', { name: 'Go' }).click()
        // An overlay that is a part of the old page goes away with it. Then a different destination of the tab bar can come with its fade.
        expect({ overlay, inPage, moves: (await page.evaluate(() => window.went)).moves }).toEqual({ overlay, inPage, moves: inPage && width === 390 ? [CROSS_FADE[0]] : [] })
        expect(await page.locator('main h1').textContent()).toBe('orders')
      }
  })

  it('app-shell/page-motion-cover: a toast and a fixed part with a name stay above the content, and a tooltip does not stop the motion', async ({ open }) => {
    const page = await open({ state: { tip: true, fixed: 'button' } })
    await page.evaluate(() => window.toast())
    await page.locator('[data-mono="toast"][data-part="container"]').waitFor()
    await page.locator('[role="tooltip"]').waitFor()
    const { moves } = await change(page, { tip: true, fixed: 'button', current: 'orders' })
    expect(moves.filter((move) => move.includes(' page '))).toEqual(FADE_THROUGH)
    expect(moves.filter((move) => /^(old|new) toast /.test(move))).toHaveLength(2)
    expect(moves.filter((move) => /^(old|new) chat /.test(move))).toHaveLength(2)
    const layer = (name: string) => page.evaluate((of) => getComputedStyle(document.documentElement, `::view-transition-group(${of})`).zIndex, name)
    expect([await layer('mono-app-shell-page'), await layer('mono-app-shell-toast-1'), await layer('chat')]).toEqual(['-1', 'auto', 'auto'])
  })

  it('app-shell/page-motion-own: each other view transition of the app stays as it is', async ({ open }) => {
    const page = await open({ state: { photos: ['bag'] } })
    await page.addStyleTag({ content: '@keyframes slide{from{opacity:0}} ::view-transition-new(root){animation:slide 400ms}' })
    await page.evaluate(() => window.toast())
    await page.locator('[data-mono="toast"][data-part="container"]').waitFor()
    // The root element has a picture, and a part of the app bar with a name also has one. The content and the toast have none.
    const { moves, cut } = await change(page, { current: 'orders' }, 'app')
    expect(moves.filter((move) => !move.includes(' mono-bag '))).toEqual([
      'group root 250ms ease',
      'group search 250ms ease',
      'new root 400ms ease slide',
      'new search 250ms ease fade-in',
      'old root 250ms ease fade-out',
      'old search 250ms ease fade-out',
    ])
    expect([cut, (await marks(page)).slice(1)]).toEqual([[Number.NaN], NONE])
    expect(await page.evaluate(() => getComputedStyle(document.documentElement, '::view-transition').pointerEvents)).toBe('auto')
    // A key does not end it, and an overlay does not end it.
    await page.keyboard.press('Shift')
    await page.evaluate(() => window.setState({ current: 'orders', dialog: true }))
    await page.waitForTimeout(100)
    expect(await left(page)).toBeGreaterThan(5)
  })

  it('app-shell/page-motion-own: while no marked change runs, the motion does not make a change on a large page slower', async ({ open }) => {
    const page = await open({ cell: 'large' })
    const shares = await page.evaluate(() => {
      const rows = document.querySelectorAll<HTMLElement>('main li')
      const flush = () => document.body.offsetHeight
      /** The shortest time of the styles for five changes. */
      const time = (act: (i: number) => void) =>
        Math.min(
          ...[0, 1, 2].map(() => {
            flush()
            const start = performance.now()
            for (let i = 0; i < 5; i++) {
              act(i)
              flush()
            }
            return performance.now() - start
          }),
        )
      const all = time((i) => (document.body.style.fontSize = `${15 + i}px`))
      return ['aria-hidden', 'data-open'].map((name) => time((i) => rows[100]?.setAttribute(name, `${i % 2 === 0}`)) / all)
    })
    // The share of the time for the styles of the full page. With a rule that examines the page at each change, it is more than one tenth.
    for (const share of shares) expect(share).toBeLessThan(0.05)
  })

  it('app-shell/page-motion-own: a view transition between two documents of the app stays as it is', async () => {
    const page = await client.browser.newPage({ viewport: { width: 1100, height: 700 } })
    const bodyOf = (current: string) =>
      renderToString(
        <AppShell label="Main" groups={[{ destinations: ['home', 'orders'].map((value) => ({ value, label: value, icon: null, href: `/${value}` })) }]} current={current}>
          <h1>{current}</h1>
        </AppShell>,
      )
    const script = `addEventListener('pagereveal', ({ viewTransition }) => {
      window.pictures = viewTransition?.ready.then(() => document.getAnimations().map((move) => move.effect.pseudoElement).sort())
    })`
    await page.route('http://app.localhost/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><title>x</title><script>${script}</script><style>@view-transition{navigation:auto}</style>${bodyOf(new URL(route.request().url()).pathname.slice(1))}`,
      }),
    )
    await page.goto('http://app.localhost/home')
    await page.getByRole('link', { name: 'orders' }).first().click()
    await page.waitForURL('**/orders')
    // Firefox has no view transition between two documents.
    await page.waitForFunction(() => 'pictures' in window || !('CSSViewTransitionRule' in window))
    const pictures = await page.evaluate(() => (window as unknown as { pictures?: Promise<string[]> }).pictures)
    if (await page.evaluate(() => 'CSSViewTransitionRule' in window)) expect([...new Set(pictures)]).toEqual(['group', 'new', 'old'].map((part) => `::view-transition-${part}(root)`))
    expect(await page.locator('main h1').textContent()).toBe('orders')
    await page.close()
  })

  it('app-shell/page-motion-own: when the browser refuses the motion, the page changes with no error', async ({ open }) => {
    const page = await open()
    const errors = errorsOf(page)
    const state = await page.evaluate(async () => {
      // The browser does the same in a window that does not show: it changes the page, and it gives an error to the app.
      window.changePage(() => window.setState({ current: 'orders' }))
      const change = document.activeViewTransition
      change?.skipTransition()
      await change?.finished
      await new Promise((resolve) => setTimeout(resolve, 50))
      return getComputedStyle(document.querySelector('main') as Element).opacity
    })
    expect([state, await marks(page), errors]).toEqual(['1', ['orders', ...NONE], []])
  })

  it('app-shell/page-motion-own: an error of the change comes one time, and the next change operates', async ({ open }) => {
    const page = await open()
    const errors = await page.evaluate(async () => {
      const found: string[] = []
      addEventListener('error', () => found.push('error'))
      addEventListener('unhandledrejection', () => found.push('unhandledrejection'))
      window.changePage(() => {
        throw new Error('No data')
      })
      await new Promise((resolve) => setTimeout(resolve, 200))
      return found
    })
    expect(errors).toEqual(['error'])
    expect((await change(page, { current: 'orders' })).moves).toEqual(FADE_THROUGH)
  })

  it('app-shell/page-motion-reduced: with reduced motion, the content does not move', async ({ open }) => {
    const still = [FADE_THROUGH[0], 'new page 150ms ease-out after 90ms show', FADE_THROUGH[2]]
    // A photo that is only on the new page comes in with it.
    const withPhoto = [still[0], 'new mono-shoe 150ms ease-out after 90ms show', ...still.slice(1)]
    const system = await open({ reducedMotion: 'reduce' })
    expect((await change(system, { current: 'orders' })).moves).toEqual(still)
    expect((await change(system, { signIn: true })).moves).toEqual(still)
    expect((await change(system, { photos: ['shoe'] })).moves).toEqual(withPhoto)
    // The motion axis of the language, on an element around the shell.
    const page = await open({ state: { motion: 'reduced' } })
    expect((await change(page, { motion: 'reduced', current: 'orders', photos: ['shoe'] })).moves).toEqual(withPhoto)
    // On the root element, also for a page with no shell.
    await page.evaluate(() => {
      window.setState({})
      document.documentElement.dataset.motion = 'reduced'
    })
    expect((await change(page, { signIn: true })).moves).toEqual(still)
  })
})
