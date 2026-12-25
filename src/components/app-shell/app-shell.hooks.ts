// The hooks of the App shell (contract: ir/contracts/app-shell.json): the focus of a bar that goes away, and the height of
// the tab bar. The classes set each other part of the layout (app-shell.variants.ts).
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'
import { destinationFor, shows } from '../sidebar/sidebar.link'
import { FOCUSABLE } from '@monorithm/react/hooks/use-kept-focus'
import { media } from '@monorithm/react/hooks/use-media-query'

type Part = RefObject<HTMLElement | null>

const HEADERS = ':is([data-part="header"], [data-part="phone-header"])'

/**
 * Gives the focus to the content (app-shell/skip). The content takes the focus only here, until the focus goes away or the user
 * presses a place of the content. With a permanent tabindex, a press on an empty place gives the focus to the content, and the
 * next focus stop is then the first one of the content.
 */
export function focusContent(content: HTMLElement | null, options?: FocusOptions): void {
  if (!content) return
  const end = new AbortController()
  for (const type of ['blur', 'pointerdown']) {
    content.addEventListener(
      type,
      () => {
        content.removeAttribute('tabindex')
        end.abort()
      },
      { signal: end.signal },
    )
  }
  content.tabIndex = -1
  content.focus(options)
}

const isGone = (control: HTMLElement) => !control.isConnected || !shows(control)

/**
 * app-shell/focus-stays: a bar goes away on a detail screen, and the layout hides a bar at a breakpoint. The browser then moves
 * the focus to the body. This hook moves it to the bar that shows, or to the content when no bar takes its place.
 */
export function useBarFocus(root: Part, content: Part, current: string): void {
  // The last control with the focus. An element of the content does not count: the screen keeps its own focus.
  const last = useRef<HTMLElement | null>(null)
  // The focus is outside the shell, for example in a menu that the last control opened. The menu gives it back.
  const outside = useRef(false)
  const keep = useEffectEvent(() => {
    const area = root.current
    const lost = last.current
    if (!area || !lost || outside.current || !isGone(lost)) return
    const { activeElement, body, defaultView } = area.ownerDocument
    // For a print, the layout has the width of the paper. After it, the control shows again.
    if (defaultView?.matchMedia?.('print').matches) return
    last.current = null
    if (activeElement && activeElement !== body && activeElement !== lost) return
    const inHeader = lost.closest(HEADERS) !== null
    const next =
      lost.dataset.part === 'destination' || (lost.isConnected && !inHeader)
        ? destinationFor(area, lost.dataset.value, current)
        : // A control that the app removes, for example Back, comes with a new screen.
          lost.isConnected
          ? [...area.querySelectorAll<HTMLElement>(`${HEADERS} :is(${FOCUSABLE})`)].find(shows)
          : undefined
    if (next) next.focus({ preventScroll: true })
    else focusContent(content.current, { preventScroll: true })
  })
  useLayoutEffect(() => {
    const area = root.current
    const view = area?.ownerDocument.defaultView
    if (!area || !view) return
    const page = area.ownerDocument
    // The focus is on no element. The control can be gone. After a press on an empty place, it shows, and the shell forgets it.
    const settle = () => {
      if (last.current && isGone(last.current)) keep()
      else if (page.activeElement === page.body) last.current = null
    }
    // An overlay goes away, and then it gives the focus back. No browser event tells this in Safari.
    const overlays = new MutationObserver(() =>
      view.requestAnimationFrame(() =>
        view.requestAnimationFrame(() => {
          if (!outside.current || page.activeElement !== page.body) return
          stay()
          settle()
        }),
      ),
    )
    const stay = () => {
      outside.current = false
      overlays.disconnect()
    }
    const enter = (target: Element | null) => {
      stay()
      last.current = target === area || content.current?.contains(target) ? null : (target as HTMLElement | null)
    }
    const leave = (target: Element | null) => {
      const lost = last.current
      if (!target) queueMicrotask(() => last.current === lost && settle())
      else if (lost && !area.contains(target)) {
        outside.current = true
        overlays.observe(page.body, { childList: true })
      }
    }
    const onEnter = (event: FocusEvent) => enter(event.target as Element)
    const onLeave = (event: FocusEvent) => leave(event.relatedTarget as Element | null)
    // The shell can be in a frame with a window of its own. The hook useMediaQuery reads only the window of the script.
    const layouts = typeof view.matchMedia === 'function' ? [media.fromTablet, media.fromDesktop].map((query) => view.matchMedia(query)) : []
    if (area.contains(page.activeElement)) enter(page.activeElement)
    for (const layout of layouts) layout.addEventListener('change', keep)
    area.addEventListener('focusin', onEnter)
    area.addEventListener('focusout', onLeave)
    return () => {
      stay()
      for (const layout of layouts) layout.removeEventListener('change', keep)
      area.removeEventListener('focusin', onEnter)
      area.removeEventListener('focusout', onLeave)
    }
  }, [root, content])
  // After each render of the shell, before the browser paints.
  useLayoutEffect(() => keep())
}

/**
 * app-shell/focus-hidden: a label that goes to a second line makes the tab bar higher than its token. The scroll padding of the
 * document uses this height (SCROLL in app-shell.variants.ts).
 */
export function useTabBarHeight(bar: Part, shown: boolean): void {
  useEffect(() => {
    const element = bar.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const page = element.ownerDocument
    const measure = () => {
      // During a transition between two screens, the document has two shells.
      const bars = [...page.querySelectorAll<HTMLElement>('[data-mono="app-shell"] > [data-part="tab-bar"]')]
      const height = Math.max(0, ...bars.map((other) => other.offsetHeight))
      page.documentElement.style.setProperty('--app-shell-tab-bar', height ? `${height}px` : '')
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
      measure()
    }
  }, [bar, shown])
}
