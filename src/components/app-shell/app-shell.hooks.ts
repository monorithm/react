// The hooks of the App shell (contract: ir/contracts/app-shell.json). They keep the focus when a bar or a screen goes away, and
// they measure the tab bar. The classes set each other part of the layout (app-shell.variants.ts).
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'
import { destinationFor, shows } from '../sidebar/sidebar.link'
import { FOCUSABLE } from '@monorithm/react/hooks/use-kept-focus'
import { media } from '@monorithm/react/hooks/use-media-query'

type Part = RefObject<HTMLElement | null>

export const HEADERS = ':is([data-part="header"], [data-part="phone-header"])'
export const TAB_BAR = '[data-part="tab-bar"]'

/**
 * Gives the focus to the content (app-shell/skip). The content takes the focus only here, until the focus goes away or the user
 * presses a place of the content. With a permanent tabindex, a press on an empty place gives the focus to the content. The next
 * focus stop is then the first one of the content.
 */
export function focusContent(content: HTMLElement | null, options?: FocusOptions): void {
  if (!content) return
  const end = new AbortController()
  for (const type of ['blur', 'pointerdown']) {
    content.addEventListener(
      type,
      () => {
        // The user goes to a different window. The content is still the active element, and it gets the focus after that.
        if (type === 'blur' && content.ownerDocument.activeElement === content) return
        content.removeAttribute('tabindex')
        end.abort()
      },
      { signal: end.signal },
    )
  }
  content.tabIndex = -1
  content.focus(options)
}

/** The last control with the focus. */
interface Last {
  control: HTMLElement
  /** The screen of a control in the content. A control of a bar has none. */
  screen: string | null
  /** The parts of the content at that time. When none is left, a different screen shows. */
  parts: Element[]
}

/**
 * The last control of a shell that goes away with the focus. An app can have a shell in each page: the next shell reads it in
 * the same render.
 */
const handedOver = new WeakMap<Document, Last>()

/** The parts of the content. An element that contains all the others, for example the root of a page, is not a part. */
function partsOf(content: HTMLElement): Element[] {
  let parts = [...content.children]
  while (parts.length === 1 && parts[0]?.childElementCount) parts = [...parts[0].children]
  return parts
}

const isGone = (control: HTMLElement) => !control.isConnected || !shows(control)

/** The control that takes the place of a control that does not show. */
function placeOf(lost: HTMLElement, area: HTMLElement, current: string): HTMLElement | undefined {
  const inHeader = lost.closest(HEADERS) !== null
  if (lost.dataset.part === 'destination' || (lost.isConnected && !inHeader)) return destinationFor(area, lost.dataset.value, current)
  // A control that the app removes, for example Back, comes with a new screen: the content gets the focus.
  return lost.isConnected ? [...area.querySelectorAll<HTMLElement>(`${HEADERS} :is(${FOCUSABLE})`)].find(shows) : undefined
}

/**
 * app-shell/focus-stays: a bar goes away on a detail screen, and the layout hides a bar at a breakpoint. The browser then moves
 * the focus to the body. This hook moves it to the bar that shows, or to the content when no bar takes its place.
 * app-shell/new-screen: when a different screen opens, a link of the old screen goes away. The content then gets its focus.
 */
export function useShellFocus(root: Part, content: Part, current: string, detail: boolean): void {
  const screen = `${current} ${detail}`
  const screenNow = useEffectEvent(() => screen)
  const last = useRef<Last | null>(null)
  // The focus is in an overlay that the last control opened, for example a menu. This is the child of the body that has it. While
  // the overlay is there, the focus is its task, also after a press on its backdrop. At the close, it gives the focus back.
  const overlay = useRef<Element | null>(null)
  const keep = useEffectEvent(() => {
    const area = root.current
    const lost = last.current
    if (!area || !lost || overlay.current || !isGone(lost.control)) return
    // While a screen shows, it keeps its own focus. Two screens can have the same destination and the same level: a content with
    // no part of the old content is a different screen.
    if (lost.screen === screen && lost.parts.some((part) => part.isConnected)) return
    const page = area.ownerDocument
    // For a print, the layout has the width of the paper. After it, the control shows again.
    if (page.defaultView?.matchMedia?.('print').matches) return
    last.current = null
    const { control } = lost
    const isFree = () => !page.activeElement || page.activeElement === page.body || page.activeElement === control
    if (!isFree()) return
    // A component can replace its control at a breakpoint, for example a menu. The new control has the same id.
    const same = (!control.isConnected && control.id && page.getElementById(control.id)) || control
    const next = !isGone(same) ? same : lost.screen === null ? placeOf(same, area, current) : null
    next?.focus({ preventScroll: true })
    // An element with the id of the control is not always a control.
    if (isFree()) focusContent(content.current, { preventScroll: true })
  })
  useLayoutEffect(() => {
    const area = root.current
    const view = area?.ownerDocument.defaultView
    if (!area || !view) return
    const page = area.ownerDocument
    // The focus is on no element. The control can be gone. After a press on an empty place, it shows, and the shell forgets it.
    const settle = () => {
      if (last.current && isGone(last.current.control)) keep()
      else if (page.activeElement === page.body) last.current = null
    }
    const follow = (target: Element | null) => {
      overlay.current = [...page.body.children].find((child) => child.contains(target)) ?? null
    }
    // Safari sends no event when the element with the focus goes away: a control, or an overlay. A router can also show the old
    // content until the next content is ready, and the shell then has no render.
    const changes = new MutationObserver(() => {
      if (overlay.current?.isConnected) return
      if (!overlay.current) {
        if (last.current?.control.isConnected === false) keep()
        return
      }
      view.requestAnimationFrame(() =>
        view.requestAnimationFrame(() => {
          if (!overlay.current) return
          // An item of a menu can open a dialog. The focus is then in the dialog.
          if (page.activeElement !== page.body) return follow(page.activeElement)
          stay()
          // The overlay gave the focus to no control, for example because its own control does not show.
          if (last.current && !isGone(last.current.control)) last.current.control.focus({ preventScroll: true })
          else keep()
        }),
      )
    })
    const stay = () => {
      overlay.current = null
      changes.disconnect()
    }
    const enter = (target: Element) => {
      stay()
      const inContent = content.current?.contains(target) ? content.current : null
      last.current = { control: target as HTMLElement, screen: inContent && screenNow(), parts: inContent ? partsOf(inContent) : [] }
      changes.observe(area, { childList: true, subtree: true })
    }
    const leave = (target: Element | null) => {
      const lost = last.current
      if (!target) queueMicrotask(() => last.current === lost && settle())
      else if (lost && !area.contains(target)) {
        follow(target)
        changes.observe(page.body, { childList: true })
      }
    }
    const onEnter = (event: FocusEvent) => enter(event.target as Element)
    const onLeave = (event: FocusEvent) => leave(event.relatedTarget as Element | null)
    // Chrome and Safari send an event when the layout hides the element with the focus. The HTML standard has no event for it.
    // The shell can be in a frame with a window of its own, and the hook useMediaQuery reads only the window of the script.
    const layouts = typeof view.matchMedia === 'function' ? [media.fromTablet, media.fromDesktop].map((query) => view.matchMedia(query)) : []
    if (page.activeElement && area.contains(page.activeElement)) enter(page.activeElement)
    else last.current = handedOver.get(page) ?? last.current
    for (const layout of layouts) layout.addEventListener('change', keep)
    area.addEventListener('focusin', onEnter)
    area.addEventListener('focusout', onLeave)
    return () => {
      if (last.current && (overlay.current ?? area).contains(page.activeElement)) {
        handedOver.set(page, { ...last.current, parts: [] })
        queueMicrotask(() => handedOver.delete(page))
      }
      stay()
      for (const layout of layouts) layout.removeEventListener('change', keep)
      area.removeEventListener('focusin', onEnter)
      area.removeEventListener('focusout', onLeave)
    }
  }, [root, content])
  // After each render of the shell, before the browser paints.
  useLayoutEffect(() => keep())
}

/** The bars that cover the content, each with the custom property of its height. */
const BARS = { '--app-shell-header': HEADERS, '--app-shell-tab-bar': TAB_BAR }

/**
 * app-shell/focus-hidden: a second row makes the app bar higher than its token, and a label that goes to a second line makes the tab
 * bar higher. The scroll padding of the document uses these heights (SCROLL in app-shell.variants.ts). The pictures of a change of
 * the page end at the bars (app-shell.page-motion.ts). `shown` tells which bars the shell has.
 */
export function useBarHeights(root: Part, shown: string): void {
  useEffect(() => {
    const area = root.current
    if (!area || typeof ResizeObserver === 'undefined') return
    const page = area.ownerDocument
    const measure = () => {
      for (const [name, bar] of Object.entries(BARS)) {
        // During a transition between two screens, the document has two shells. A bar that does not show has no height.
        const bars = [...page.querySelectorAll<HTMLElement>(`[data-mono="app-shell"] > ${bar}`)]
        const height = Math.max(0, ...bars.map((other) => other.offsetHeight))
        page.documentElement.style.setProperty(name, height ? `${height}px` : '')
      }
    }
    const observer = new ResizeObserver(measure)
    for (const bar of area.querySelectorAll(`:scope > :is(${Object.values(BARS).join()})`)) observer.observe(bar)
    return () => {
      observer.disconnect()
      measure()
    }
  }, [root, shown])
}
