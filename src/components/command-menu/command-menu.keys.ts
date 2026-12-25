// The keys that open the command menu from each place of the page (command-menu/open-keys), and Back on a phone
// (command-menu/phone).
import { useEffect, useEffectEvent } from 'react'

/** all: Ctrl K, Command K, and the / key. ctrl-k: the / key does nothing. none: only the app opens the menu. */
export type CommandMenuKeys = 'all' | 'ctrl-k' | 'none'

/** The same keys for assistive technology, on the trigger (command-menu/trigger). */
export const keyShortcuts: Record<CommandMenuKeys, string | undefined> = {
  all: 'Control+K Meta+K /',
  'ctrl-k': 'Control+K Meta+K',
  none: undefined,
}

/** The types of an input that takes no text. */
const NO_TEXT = new Set(['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit'])

/** True when a key types in this element (command-menu/open-keys). */
function takesText(target: EventTarget | undefined): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLInputElement) return !NO_TEXT.has(target.type)
  return target.matches('textarea, select') || target.closest('[contenteditable]:not([contenteditable="false"])') !== null
}

/** The K key. On a keyboard with a different alphabet, the place of the key counts. */
const isK = (event: KeyboardEvent) => event.key.toLowerCase() === 'k' || (event.code === 'KeyK' && !/^[a-z]$/i.test(event.key))

/** In a text on a Mac, Control K removes the end of the line. */
const isMac = () => /mac|iphone|ipad/i.test(navigator.platform)

interface KeysOptions {
  keys: CommandMenuKeys
  open: boolean
  /** An element at the place of the menu in the page. A modal dialog hides this place from assistive technology. */
  place: () => Element | null
  onToggle: () => void
}

export function useCommandKeys({ keys, open, place, onToggle }: KeysOptions) {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.altKey) return
    const target = event.composedPath()[0]
    const command = event.ctrlKey || event.metaKey
    if (command) {
      if (!isK(event) || event.shiftKey || (event.ctrlKey && isMac() && takesText(target))) return
    } else if (keys !== 'all' || open || event.key !== '/' || takesText(target)) return
    // command-menu/open-block: a different modal dialog is open.
    if (!open && place()?.closest('[aria-hidden="true"], [inert]')) return
    // The key does not start the search of the browser.
    event.preventDefault()
    if (!event.repeat) onToggle()
  })
  useEffect(() => {
    if (keys === 'none') return undefined
    const listener = (event: KeyboardEvent) => onKey(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [keys])
}

interface Watcher {
  onclose: (() => void) | null
  destroy: () => void
}

/** command-menu/phone: Back closes the menu. The CloseWatcher of the browser gets Back. */
export function useBack(open: boolean, onBack: () => void) {
  const back = useEffectEvent(onBack)
  useEffect(() => {
    const Closer = (globalThis as { CloseWatcher?: new () => Watcher }).CloseWatcher
    if (!open || !Closer) return undefined
    const watcher = new Closer()
    watcher.onclose = () => back()
    return () => watcher.destroy()
  }, [open])
}
