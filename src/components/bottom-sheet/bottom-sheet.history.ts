// bottom-sheet/web-back: on the web, an open modal sheet adds a history entry. The Back button of the browser, and the
// back gesture of Android, go back one entry and close the sheet. When the sheet closes in a different way, the
// sheet removes its entry with history.back(). A link or a router that closes the sheet goes to its new address after the
// close, and a history.back() stops it. Thus the sheet waits, and it keeps the entry when the page goes to a new address.
//
// The app does not know this entry. It gets a popstate only for a step to a different page, or for a state that it does not have
// yet. What it writes into the state while the page is at the entry of a sheet is for the page below.
import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { addOverlay, overlays } from '@monorithm/react/hooks/use-back'
import { setFirstPopstate } from '@monorithm/react/lib/first-popstate'

/** The key of the entry in the state of the history. */
const KEY = 'monoBottomSheet'
/** The longest wait for the popstate of one step, in ms. */
const SETTLE = 500
/** The wait before a sheet that closed removes its entry, in ms. A router can load its next page in this time. */
const LEAVE = 500
/** The wait at the entry of a closed sheet after a step from a different page, in ms. A guard of the router can go back in this time. */
const PAUSE = 50
/** The other two looks at the entry, after a change of the document: an app can write its address with a limit of the rate. */
const LOOKS = [150, 600]

const entryOf = (state: unknown): unknown => (state && typeof state === 'object' ? (state as Record<string, unknown>)[KEY] : undefined)

/** The tokens of the open sheets. */
const open = new Set<string>()
/** These tokens, and the ones of the sheets that closed a moment ago: a router can still write into their entry. */
const live = new Set<unknown>()
/**
 * The number of the last token. A sheet gets a new token each time it opens: its old entry can still be in the history. The first
 * number is different at each start of the module: after a reload or a hot reload, no sheet has the token of an old entry.
 */
let tokens = Math.floor(Math.random() * 1e9)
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
let limit: ReturnType<typeof setTimeout> | undefined
let backInProgress = false
/** The place at the start of that step. Undefined: the app went to a different page after it. */
let origin: string | undefined
const placeNow = (): string => `${window.history.length} ${window.location.href}`
/** A Back of the user met the entry of a closed sheet: the page goes back one more time. */
let owed = false
/** The sheets do not know this step of the user yet: the page is at the entry of a closed sheet, and it goes past it. */
let untold = false
/**
 * The tokens of the entries that have the newest state of their page: the app can write into the state while a sheet is open.
 * After a step to the page below, the page has the newest state.
 */
const newest = new Set<unknown>()
/** The state of the entry of a sheet, at the start of the step to the entry below it. */
let sheetState: Record<string, unknown> | undefined
/** A Forward went from the page to the entry of a closed sheet above it. The app does not know this step. */
let hidden = false
/**
 * The last step in the history: it was a Forward (ahead), a Forward of one entry (next), or it changed the address (moved). Only a
 * browser with the Navigation API tells that it was a Forward.
 */
let ahead = false
let next = false
let moved = false
/** The scroll position of the page just before the popstate of that step. */
let place = 0
/** The listeners of the app get the popstate of a step between the entry of a sheet and its page now. */
let stepping = false
/** They get a popstate from this module now, and not from the browser. */
let telling = false
/** The last step was a step of a sheet: the router of the app counts 0 entries for it. */
let isStill = false
/** How many times a guard of the router took back that step. */
let undone = 0
/** This module adds the entry, and not the app. */
let adding = false
/** The entry of a sheet, while the page is at this entry: its key, and the address and the state when the page came to it. */
let held: { key: unknown; url: string; state: Record<string, unknown> } | undefined
/** The current entry of a sheet is the last one in the history: no popstate came after this module added it. */
let isLast = false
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
 * Writes the state of the current entry, or adds an entry. A router can put its own functions in window.history, for example TanStack
 * Router: it loads the data of the page again at each call. Thus this module calls the functions of the browser.
 */
const write = (type: 'pushState' | 'replaceState', state: unknown): void => History.prototype[type].call(window.history, state, '')
/** The part of the state that the app wrote, or the part of this module. */
const partOf = (state: Record<string, unknown> | undefined, owner: 'app' | 'module') =>
  Object.fromEntries(Object.entries(state ?? {}).filter(([key]) => (key === KEY || key === MODE) === (owner === 'module')))
/** The state of the app as a text. JSON writes a Map and a Set as {}, thus they have no text. */
const textOf = (state: Record<string, unknown>): string =>
  JSON.stringify(partOf(state, 'app'), (_, value: unknown) => {
    if (value && typeof value === 'object' && !/Object|Array\]/.test(Object.prototype.toString.call(value))) throw new TypeError('no text')
    return value
  })
/** Is the state of the app the same in the two entries? `unknown` is the answer for a state that has no text. */
function isSame(one: Record<string, unknown> | undefined, other: Record<string, unknown>, unknown = false): boolean {
  try {
    return one !== undefined && textOf(one) === textOf(other)
  } catch {
    return unknown
  }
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
  write('replaceState', { ...state, [MODE]: mode })
  history.scrollRestoration = 'manual'
  adding = true
  write('pushState', { ...state, [KEY]: token })
  adding = false
  isLast = true
  history.scrollRestoration = mode
  newest.add(token)
  hidden = false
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
    write('replaceState', Object.keys(state).length ? state : null)
  } else if (marked && entryOf(state) === undefined) history.scrollRestoration = marked as ScrollRestoration
}

/** Removes the key of a sheet from the state: the entry is a page of the app. */
function giveEntryBack(): void {
  const { [KEY]: _sheet, ...state } = stateOf()
  held = seen = undefined
  write('replaceState', state)
  spent = false
}

/** This module writes the key of the sheet again. */
let keeping = false
/** The last time that it did this: the state of the app, the moment, and how many times in turn the app wrote this state. */
let kept: { state: Record<string, unknown>; at: number; times: number } | undefined
/**
 * A router wrote a new state with no copy of the other keys, for example at a refresh, at a server action, or when the app sends a
 * form. At the address where the sheet opened, the entry is still the one of the sheet, thus it gets its key back. A router always
 * writes its own keys, thus the new state has a key of the state before it. An app can also write only a mark, for example
 * { step: 2 }, or no state: then the entry is a page of the app. It is also a page some time after the close of the sheet.
 */
function keepEntry(key: unknown, before: Record<string, unknown>): void {
  const state = stateOf()
  // An app that puts its own state back at each change of the entry also keeps the entry.
  if (keeping || !(live.has(key) || backInProgress) || !Object.keys(state).some((name) => name in before)) return
  // An app can also put its state back a moment later, for example in an effect. Then each write starts the next one, until the browser
  // stops all steps of the app. Thus the entry is a page of the app after some writes of the same state.
  const at = performance.now()
  const times = kept && at - kept.at < LEAVE && isSame(kept.state, state, true) ? kept.times + 1 : 1
  kept = { state, at, times }
  if (times > 4) return void live.delete(key)
  spent ||= !open.has(key as string)
  keeping = true
  write('replaceState', { ...state, [KEY]: key })
  keeping = false
}

/**
 * A browser with no Navigation API, for example Safari before 26.2, does not tell from which entry a step starts, and it does not
 * tell a new entry. Thus, while the entry of a sheet is the current one, this module looks at it at each change of the document.
 * This is what it saw at the last look.
 */
let seen: { state: Record<string, unknown>; url: string; entries: number } | undefined
let changes: MutationObserver | undefined
let looks: ReturnType<typeof setTimeout>[] = []
function see(): void {
  // A listener of the app got a popstate before this module: the page can be at a different entry. The next look comes after this event.
  if (window.navigation || window.event instanceof PopStateEvent) return
  const entries = window.history.length
  // A new page of the app does not make the history longer when a Forward entry goes away, or at the limit of 50 entries. Then this
  // module cannot know if the app wrote into the entry or added a page.
  const isSamePlace = isLast && entries === seen?.entries && entries < 50 && seen.url === window.location.href
  if (isSamePlace && entryOf(stateOf()) === undefined) keepEntry(entryOf(seen?.state), seen?.state ?? {})
  // The app added a page with a copy of the state of a sheet, for example for a photo. A new document in a frame also adds an entry,
  // but then the state of this page stays the same object, until the app writes into it.
  if (seen && stateOf() !== seen.state && entryOf(stateOf()) === entryOf(seen.state) && entries > seen.entries) giveEntryBack()
  const state = stateOf()
  // The app added a page during the step back of this module.
  if (backInProgress && entryOf(state) !== entryOf(sheetState)) origin = undefined
  seen = entryOf(state) === undefined ? undefined : { state, url: window.location.href, entries }
  changes ??= new MutationObserver(() => {
    see()
    for (const next of looks) clearTimeout(next)
    looks = LOOKS.map((wait) => setTimeout(() => typeof window !== 'undefined' && see(), wait))
  })
  if (seen) changes.observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
  else changes.disconnect()
}

/** The page can go away before a timer, for example at the end of a test in jsdom. */
const later = (run: () => void, wait = 0): void => void setTimeout(() => typeof window !== 'undefined' && run(), wait)

function settle(): void {
  clearTimeout(limit)
  backInProgress = false
  for (const start of waiting.splice(0)) start()
}
/** Starts the time limit of the sheets that wait. It counts from the last step: the page can go past more than one entry. */
function limitWait(): void {
  clearTimeout(limit)
  if (waiting.length > 0) limit = setTimeout(settle, SETTLE)
}

function goBack(): void {
  // The timer of a closed sheet and a popstate can come at the same moment: two backs go one page too far.
  if (backInProgress) return
  backInProgress = true
  limitWait()
  // The user visited a page from a sheet, and went Back. A Forward goes past the entry of the sheet to that page.
  if (ahead && window.navigation.canGoForward) return window.history.forward()
  origin = placeNow()
  sheetState = stateOf()
  window.history.back()
}

function install(): void {
  if (installed) return
  installed = true
  const mark = () => {
    left = performance.now()
  }
  window.addEventListener('click', ({ target }) => target instanceof Element && target.closest('a[href]') && mark(), true)
  if (!window.navigation) {
    // A visit to a different document adds an entry. When the browser brings this page back from its cache, the page is at the same
    // entry, but the state can be a new object.
    window.addEventListener('pageshow', () => {
      seen = undefined
      see()
    })
    // The app can add a page at a press and change only a frame, for example for the next photo.
    window.addEventListener('click', () => later(() => seen && see()), true)
    // A frame has a new document. The browser does not tell if the frame or the app added a new entry. Here, the frame did: a look
    // before this event sees a page of the app.
    document.addEventListener(
      'load',
      ({ target }) => {
        if (!seen) return
        if (target instanceof HTMLIFrameElement) seen.entries = window.history.length
        see()
      },
      true,
    )
  }
  const indexNow = () => window.navigation.currentEntry?.index ?? 0
  const tell = () => {
    telling = stepping = true
    window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }))
    telling = stepping = false
  }
  // In Chrome, a router that started before the first component of this package loaded gets each step of a sheet. The guard of a form
  // that is not saved asks the user, and then it takes the step back: it goes back by the entries of the step. This number is 0, and
  // history.go(0) loads the document again: the form loses its values. The page is at its place already, thus this module only sends
  // the popstate that the guard waits for. If it does not get one, it takes the next Back of the user for its own step.
  const undo = () => {
    undone += 1
    // After a Forward to the entry of a closed sheet, the page goes back: this is the step of the guard.
    if (ahead) ahead = false
    // A guard that does not wait takes back also this popstate. After the 0 of the app below, a guard asks one more time, and it also
    // waits for its popstate.
    else if (undone < 4) later(tell)
  }
  const { go } = window.history
  window.history.go = (steps) => {
    // The router changes the sign of 0. TanStack Router before 1.170.33 always goes forward by 1, thus to the entry of the closed sheet.
    const isLastEntry = !window.navigation?.entries()[indexNow() + 2]
    const isUndo = Object.is(steps, -0) || (steps === 1 && isLastEntry && Object.hasOwn(window.history, 'pushState'))
    // If the user leaves, React Router does the step one more time, with 0. After that, a 0 is for the app: it loads the document again.
    // If the user stays, the first 0 of the app looks the same: it only sends a popstate.
    if (isStill && (isUndo || (undone === 1 && steps === 0))) undo()
    else go.call(window.history, steps)
  }
  window.navigation?.addEventListener('navigate', (event) => {
    const { navigationType, destination } = event
    // A guard can also go back immediately, with a 0 that has no sign, or with the function of the browser. And an app can load the
    // document again at each popstate. A step of a sheet is not a step of the app.
    if (stepping && navigationType === 'reload') {
      event.preventDefault()
      return undo()
    }
    sheetState = undefined
    if (navigationType !== 'traverse') {
      origin = undefined
      if (!destination.sameDocument) mark()
      return
    }
    if (destination.index === indexNow() - 1 && entryOf(stateOf()) !== undefined) sheetState = stateOf()
  })
  window.navigation?.addEventListener('currententrychange', ({ navigationType, from }) => {
    const key = entryOf(stateOf())
    const isReplace = navigationType === 'replace'
    if (isReplace && held && key === undefined) {
      if (held.url === window.location.href) keepEntry(held.key, held.state)
      return
    }
    if (!isReplace || key !== held?.key) held = key === undefined ? undefined : { key, url: window.location.href, state: stateOf() }
    if (isReplace) return
    // In a busy Firefox, the page can move a long time after the start of the step, and before this event.
    place = window.scrollY
    const steps = navigationType === 'traverse'
    ahead = steps && from.index < indexNow()
    next = steps && from.index === indexNow() - 1
    moved = steps && from.url !== window.location.href
    isStill = stepping = !moved && (sheetState !== undefined || (next && isOld()))
    undone = 0
    // The popstate comes before this timer.
    if (stepping) later(() => void (stepping = false))
    if (steps) return
    spent = false
    // The app added a page with a copy of the state of a sheet, for example for a photo.
    if (!adding && key !== undefined) giveEntryBack()
  })
  const look = (event: PopStateEvent) => {
    if (telling) return
    // A router that started before the first component of this package loaded got this step already, and Next.js goes to the top of
    // the page. A step of a sheet does not move the page. A smooth scroll only starts here, and this does not stop it: an app with
    // scroll-behavior: smooth also needs the attribute data-scroll-behavior="smooth" of Next.js.
    if (stepping && window.scrollY !== place) window.scrollTo({ top: place, behavior: 'instant' })
    isLast = false
    const own = backInProgress
    const here = stateOf()
    const marked = here[MODE]
    // With no Navigation API: the user went from the entry of a sheet to an entry with the same state, thus to its page. The entry
    // of a closed sheet can also be above it.
    const last = !own && seen?.entries === window.history.length && !isOld() && isSame(seen.state, here) ? seen : undefined
    if (!window.navigation) moved = last !== undefined && last.url !== window.location.href
    const from = sheetState ?? last?.state
    sheetState = seen = undefined
    // The step between the entry of a sheet and its page changes nothing for the app. A router must not see it: a popstate stops a
    // route change that still loads its next page, it loads the data of this page again, and with the guard of a form that is not
    // saved, React Router loads the document again. But if the app added a page at the same moment, that page is gone, and the
    // router must know it.
    const passed = from !== undefined && from[KEY] !== here[KEY]
    // The page below a new entry of a sheet has the key of the mode. If it is not there, this step goes to a different page: a frame
    // in the page has its own entries, and it got the step of this module before.
    const isBelow = marked !== undefined || !newest.has(from?.[KEY])
    const inPage = isBelow && (ahead ? next && isOld() : own ? (hidden && origin !== undefined) || placeNow() === origin : passed && !moved)
    // With no Navigation API, a step of the user can go to each entry.
    if (!own && !last && !window.navigation) newest.clear()
    // The page gets the newest state. But its own state can be newer than the one of this entry, for example after a Back to the
    // page and a new value there. If the app got the state of this entry in the meantime, it must know the state of the page.
    const isNewest = passed && newest.delete(from[KEY])
    if (inPage && ahead) newest.delete(here[KEY])
    const isKnown = inPage && (ahead || hidden || isNewest || isSame(from, here))
    hidden = inPage && (ahead || hidden)
    if (isKnown) event.stopImmediatePropagation()
    if (inPage && isNewest && !isSame(from, here)) write('replaceState', { ...partOf(from, 'app'), ...partOf(here, 'module') })
    origin = undefined
    // A Back from the entry of a sheet that closed changes nothing on the screen: the page goes back one more time. If the app
    // wrote a new address into that entry, for example a filter, the Back is for that address.
    const again = spent && !own && !moved && (marked !== undefined || from !== undefined)
    spent = false
    untold ||= !own
    if (!window.navigation) {
      isStill = inPage || isOld()
      undone = 0
    }
    // The browser reads the mode after the popstate, thus the change comes later. The app can go to a different page in the
    // listeners, thus the mode comes first.
    later(() => {
      if (own) backInProgress = false
      giveModeBack(marked)
      see()
      // A sheet that closes below a newer entry cannot remove its entry. A second sheet is open, or the user went to a
      // different page from the sheet. The next Back to that entry goes past it.
      if (isOld()) {
        owed ||= again
        if (own || again || isKnown) return goBack()
        // The app knows this step, and a guard of its router can go back to the page before. In Safari, a second step stops that
        // step. Thus the page waits, and looks again. A Back of the user in this time goes one more time, as after a close.
        spent = true
        return later(() => isOld() && goBack(), PAUSE)
      }
      // Now the page is past each entry of a closed sheet. If the user started there, nothing changed on the screen yet.
      if (again || owed) {
        owed = untold = false
        return window.history.back()
      }
      if (untold) for (const listener of [...listeners]) listener()
      untold = false
      if (!backInProgress) settle()
    })
  }
  setFirstPopstate(look)
  // One time for each document: after a reload, or after a Back from a different document, the page can be at an entry of
  // the document before. The mode of that entry comes back, and the page goes past the entry of a sheet that is not open.
  later(() => {
    giveModeBack()
    if (!isOld() || backInProgress) return
    // The app can have written its newest state while the sheet was open.
    newest.add(entryOf(stateOf()))
    goBack()
  })
}

/** Adds a history entry while `active` is true. A Back to the previous entry calls onBack. If the sheet then stays, it gets a new entry. */
export function useBackEntry(active: boolean, onBack: () => void): void {
  const back = useRef(onBack)
  back.current = onBack
  useEffect(install, [])
  useEffect(() => {
    if (!active || typeof window === 'undefined') return
    const token = `sheet-${(tokens += 1)}`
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
      // A sheet that opens in the render that closes a different sheet takes its entry. The second run of the effect (React
      // strict mode) takes the entry of the first run.
      if (isOld()) {
        if (newest.delete(entryOf(state))) newest.add(token)
        write('replaceState', entry)
      } else if (entryOf(state) !== token) push(token)
      see()
      listeners.add(onPop)
    }
    const begin = () => {
      if (!backInProgress) return start()
      waiting.push(start)
      limitWait()
    }
    open.add(token)
    live.add(token)
    const remove = addOverlay({ close: () => back.current(), hasEntry: true })
    begin()
    return () => {
      stopped = true
      clearTimeout(timer)
      if (waiting.includes(start)) {
        waiting.splice(waiting.indexOf(start), 1)
        limitWait()
      }
      listeners.delete(onPop)
      open.delete(token)
      remove()
      // A new run takes the entry. Else the sheet closed in a different way: remove the entry. The wait lets the app add its
      // next page first: a push between the back and its popstate brings the user back to this page.
      const isOwn = () => entryOf(window.history.state) === token
      spent ||= isOwn()
      // The app wrote a new address, for example a filter, while the sheet was open or a short time after the close: the entry is
      // a page of the app now.
      const isPage = () => {
        see()
        if (!isOwn() || window.location.href === address) return false
        giveEntryBack()
        return true
      }
      queueMicrotask(() => {
        if (isPage()) return void live.delete(token)
        later(() => {
          const isApp = isPage()
          live.delete(token)
          if (isApp) return
          spent &&= isOld()
          if (isOwn() && !isLeaving()) goBack()
        }, LEAVE)
      })
    }
  }, [active])
}

// After a reload, an app that renders a sheet only while it is open has no sheet on the page, but the page can be at the entry
// of that sheet.
if (typeof window !== 'undefined') install()
