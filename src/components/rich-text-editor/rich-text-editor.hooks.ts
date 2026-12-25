// The hooks of the Rich text editor: the engine, its state, the axes for a portal, and the on-screen keyboard.
import { type RefObject, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createEngine, type Engine, type EngineOptions, type Store } from './rich-text-editor.engine'

/** One engine for the life of the component. It reads the latest options. */
export function useEngine(options: EngineOptions): Engine {
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })
  const [engine] = useState(() => createEngine(latest))
  return engine
}

/** A part of the state of an engine. The component renders again only when this part changes. */
export function useStore<T, Part>(store: Store<T>, part: (value: T) => Part): Part {
  const get = () => part(store.get())
  return useSyncExternalStore(store.subscribe, get, get)
}

const never = () => () => {}
/** False on the server and in the hydration. Lexical needs the document. */
export const useClient = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  )

/** The axes of the field, for a portal: the portal is not inside the elements of the field. */
export interface EditorAxes {
  theme?: string
  density?: string
  motion?: string
  lang?: string
  dir: 'ltr' | 'rtl'
}
export const NO_AXES: EditorAxes = { dir: 'ltr' }

export function axesOf(element: Element | null): EditorAxes {
  if (!element) return NO_AXES
  const axis = (name: string) => element.closest(`[${name}]`)?.getAttribute(name) ?? undefined
  return { theme: axis('data-theme'), density: axis('data-density'), motion: axis('data-motion'), lang: axis('lang'), dir: getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr' }
}

/** The direction of the layout around the element, for the arrow keys of the toolbar. */
export function useDirectionOf(ref: RefObject<Element | null>): 'ltr' | 'rtl' {
  const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr')
  // The direction can change with an attribute far above the field. Thus the field looks after each render.
  useLayoutEffect(() => {
    setDir(axesOf(ref.current).dir)
  })
  return dir
}

/**
 * The smallest height of an on-screen keyboard in px. With a hardware keyboard, a tablet shows only a bar of about 70 px
 * (rich-text-editor/keyboard-toolbar).
 */
const KEYBOARD = 120

function subscribeToView(onChange: () => void): () => void {
  const view = window.visualViewport
  view?.addEventListener('resize', onChange)
  view?.addEventListener('scroll', onChange)
  return () => {
    view?.removeEventListener('resize', onChange)
    view?.removeEventListener('scroll', onChange)
  }
}

/** The height of the on-screen keyboard, or 0. A zoom with two fingers also makes the view small: it is not a keyboard. */
function keyboardHeight(): number {
  const view = window.visualViewport
  if (!view || view.scale > 1.01) return 0
  const height = Math.round(window.innerHeight - view.height - view.offsetTop)
  return height > KEYBOARD ? height : 0
}
export const useKeyboardHeight = (): number => useSyncExternalStore(subscribeToView, keyboardHeight, () => 0)

/** The part of the window that the keyboard does not cover, as the style of a full-screen surface. */
const viewStyle = (): string => {
  const view = window.visualViewport
  return view && view.scale <= 1.01 ? `${Math.round(view.offsetTop)} ${Math.round(view.height)}` : ''
}
export function useViewStyle(): Record<string, string> {
  const [top, height] = useSyncExternalStore(subscribeToView, viewStyle, () => '').split(' ')
  return height ? { '--rte-view-top': `${top}px`, '--rte-view-height': `${height}px` } : {}
}

/** True when the text is higher than its box. */
export function useScrolls(find: () => HTMLElement | null, enabled: boolean): boolean {
  const [scrolls, setScrolls] = useState(false)
  // The text and the width of the box can change with each render of the field.
  useLayoutEffect(() => {
    const element = enabled ? find() : null
    setScrolls(element !== null && element.scrollHeight > element.clientHeight)
  })
  return scrolls
}
