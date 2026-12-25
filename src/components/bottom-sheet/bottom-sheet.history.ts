// bottom-sheet/web-back: on the web, an open modal sheet adds a history entry. The Back button of the browser, and the
// back gesture of Android, go back one entry and close the sheet. When the sheet closes in a different way, the
// sheet removes its entry with history.back(). A link or a router that closes the sheet goes to its new address after the
// close, and a history.back() stops it. Thus the sheet waits, and it keeps the entry when the page goes to a new address.
import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { addOverlay, overlays } from '@monorithm/react/hooks/use-back'

/** The key of the entry in the state of the history. */
const KEY = 'monoBottomSheet'
/** The longest wait for the popstate of a history.back(), in ms. */
const SETTLE = 500
/** The wait before a sheet that closed removes its entry, in ms. A router can load its next page in this time. */
const LEAVE = 500

const entryOf = (state: unknown): unknown => (state && typeof state === 'object' ? (state as Record<string, unknown>)[KEY] : undefined)

/** The tokens of the open sheets. */
const open = new Set<string>()
/** Is the current entry of a sheet that closed? It is not a page: a Back to it changes nothing on the screen. */
const isOld = (): boolean => {
  const owner = entryOf(window.history.state)
  return typeof owner === 'string' && !open.has(owner)
}

/**
 * One listener for all sheets. A history.back() is asynchronous, and a pushState() before its popstate can cancel it.
 * Thus a sheet that opens while a back() of a different sheet is in progress waits for its popstate before it adds
 * its entry, and the listener does not give that popstate to the sheets.
 */
const listeners = new Set<() => void>()
const waiting: (() => void)[] = []
let backInProgress = false
let installed = false
/** A sheet closed, and its entry is still the current one. */
let spent = false
/** The moment of the last press on a link, or of the last visit to a different document. */
let left = -Infinity
const isLeaving = (): boolean => performance.now() - left < 2 * LEAVE
/**
 * The key of the scroll mode of the app, in the state of the entry below a sheet, while that entry has the mode manual. Each
 * entry keeps its own mode, also after a reload and after a visit to a different page.
 */
const MODE = 'monoScrollMode'
const stateOf = (): Record<string, unknown> => {
  const state: unknown = window.history.state
  return state && typeof state === 'object' ? (state as Record<string, unknown>) : {}
}

/**
 * Adds the entry of a sheet. The page next to a side sheet can scroll, thus the entry below must not bring back the
 * position that the page had when the sheet opened. The mode is a property of one entry: the new entry has the mode of the
 * app, and it brings back the position after a visit to a different page.
 */
function push(token: string): void {
  const { history } = window
  const { [MODE]: kept, ...state } = stateOf()
  const mode = (kept ?? history.scrollRestoration) as ScrollRestoration
  history.replaceState({ ...state, [MODE]: mode }, '')
  history.scrollRestoration = 'manual'
  history.pushState({ ...state, [KEY]: token }, '')
  history.scrollRestoration = mode
}

/**
 * Gives the mode back to the current entry. `marked` is the mode of the entry of the last popstate: when the app added a page
 * before this call, the new entry has a copy of the mode manual.
 */
function giveModeBack(marked?: unknown): void {
  const { history } = window
  const { [MODE]: mode, ...state } = stateOf()
  if (mode) {
    history.scrollRestoration = mode as ScrollRestoration
    history.replaceState(Object.keys(state).length ? state : null, '')
  } else if (marked && entryOf(state) === undefined) history.scrollRestoration = marked as ScrollRestoration
}

/** The page can go away before a timer, for example at the end of a test in jsdom. */
const later = (run: () => void, wait = 0): void => void setTimeout(() => typeof window !== 'undefined' && run(), wait)

function settle(): void {
  backInProgress = false
  for (const start of waiting.splice(0)) start()
}

function goBack(): void {
  // The timer of a closed sheet and a popstate can come at the same moment: two backs go one page too far.
  if (backInProgress) return
  backInProgress = true
  window.history.back()
}

function install(): void {
  if (installed) return
  installed = true
  const mark = () => {
    left = performance.now()
  }
  window.addEventListener('click', ({ target }) => target instanceof Element && target.closest('a[href]') && mark(), true)
  window.navigation?.addEventListener('navigate', (event) => {
    if (!event.destination.sameDocument && event.navigationType !== 'traverse') mark()
  })
  window.addEventListener('popstate', () => {
    const own = backInProgress
    const marked = stateOf()[MODE]
    // A Back from the entry of a sheet that closed changes nothing on the screen: the page goes back one more time.
    const again = spent && !own && marked !== undefined
    spent = false
    // The browser reads the mode after the popstate, thus the change comes later. The app can go to a different page in the
    // listeners, thus the mode comes first.
    later(() => {
      if (own) backInProgress = false
      giveModeBack(marked)
      if (!own) for (const listener of [...listeners]) listener()
      // A sheet that closes below a newer entry cannot remove its entry: a second sheet is open, or the user went to a
      // different page from the sheet. The next Back to that entry goes past it.
      if (isOld()) goBack()
      else if (again) window.history.back()
      else if (own) settle()
    })
  })
  // One time for each document: after a reload, or after a Back from a different document, the page can be at an entry of
  // the document before. The mode of that entry comes back, and the page goes past the entry of a sheet that is not open.
  later(() => {
    giveModeBack()
    if (isOld() && !backInProgress) goBack()
  })
}

/** Adds a history entry while `active` is true. A Back to the previous entry calls onBack. */
export function useBackEntry(active: boolean, token: string, onBack: () => void): void {
  const back = useRef(onBack)
  back.current = onBack
  useEffect(install, [])
  useEffect(() => {
    if (!active || typeof window === 'undefined') return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let address = ''
    const onPop = () => {
      // Back goes to the entry of the sheet below: only the sheets above it close.
      const order: unknown[] = [...open]
      if (order.indexOf(token) <= order.indexOf(entryOf(window.history.state))) return
      // An overlay with no entry is above this sheet, for example a menu: Back closes only that overlay.
      const last = overlays.at(-1)
      if (last && !last.hasEntry) last.close()
      // React closes the sheet at once: the next lines must know if the sheet is still open.
      else flushSync(() => back.current())
      // bottom-sheet/close-refused: the app can keep the sheet open. Then the next Back needs a new entry.
      clearTimeout(timer)
      if (!stopped) timer = setTimeout(begin)
    }
    const start = () => {
      if (stopped) return
      const state: unknown = window.history.state
      const entry = { ...(state && typeof state === 'object' ? state : {}), [KEY]: token }
      address = window.location.href
      spent = false
      // A sheet that opens in the render that closes a different sheet takes its entry.
      if (isOld()) window.history.replaceState(entry, '')
      // A second run of the effect (React strict mode) keeps the entry of the first run.
      else if (entryOf(state) !== token) push(token)
      listeners.add(onPop)
    }
    const begin = () => {
      if (!backInProgress) return start()
      waiting.push(start)
      timer = setTimeout(settle, SETTLE)
    }
    open.add(token)
    const remove = addOverlay({ close: () => back.current(), hasEntry: true })
    begin()
    return () => {
      stopped = true
      clearTimeout(timer)
      listeners.delete(onPop)
      open.delete(token)
      remove()
      // After the effect of a new run, the entry stays. Else the sheet closed in a different way: remove the entry. The wait
      // lets the app add its next page first: a push between the back and its popstate brings the user back to this page.
      const isOwn = () => !open.has(token) && entryOf(window.history.state) === token
      spent ||= isOwn()
      queueMicrotask(() => {
        // The app wrote a new address while the sheet was open, for example a filter: the entry is a page of the app now.
        if (isOwn() && window.location.href !== address) {
          const { [KEY]: _own, ...state } = stateOf()
          window.history.replaceState(state, '')
          spent = false
        } else
          later(() => {
            spent &&= isOld()
            if (isOwn() && !isLeaving()) goBack()
          }, LEAVE)
      })
    }
  }, [active, token])
}

// After a reload, an app that renders a sheet only while it is open has no sheet on the page, but the page can be at the entry
// of that sheet.
if (typeof window !== 'undefined') install()
