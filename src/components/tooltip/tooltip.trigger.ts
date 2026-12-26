// When a tip shows, and when it goes away (contract: tooltip, the clauses delay, focus, hover-only, stay, and press).
//
// Each button with only an icon has a tip, and most of these tips never show. Thus a trigger has only four handlers, with no
// effect and no listener. A page has one pointer and one focus: one stay for each of them is sufficient for all triggers.
import type { Dispatch, FocusEvent, KeyboardEvent, PointerEvent } from 'react'
import { durationTooltipDelay } from '@monorithm/react/tokens/numbers'

/** What keeps the tip: the pointer, the focus, or the app (defaultOpen). */
type Cause = 'pointer' | 'focus' | 'app'

/** The tip that shows. During its exit, it is leaving. */
export interface Tip {
  trigger: HTMLElement
  cause: Cause
  leaving: boolean
}

export type TipAction = { type: 'show'; trigger: HTMLElement; cause: Cause } | { type: 'hide'; cause?: Cause } | { type: 'gone' }

export function reduceTip(tip: Tip | null, action: TipAction): Tip | null {
  switch (action.type) {
    case 'show':
      // The focus keeps its tip: it does not go away when the pointer comes and goes.
      return tip?.cause === 'focus' && !tip.leaving ? tip : { trigger: action.trigger, cause: action.cause, leaving: false }
    case 'hide':
      return tip && !tip.leaving && (!action.cause || action.cause === tip.cause) ? { ...tip, leaving: true } : tip
    case 'gone':
      return tip?.leaving ? null : tip
  }
}

/**
 * The mark of a trigger. In a chip, the remove button is a trigger in a trigger: only the nearest one shows its tip. An icon
 * button that gets the mark from a Tooltip shows no tip of its own.
 */
export const TIP = 'data-mono-tip'

/** The trigger of each tip that shows: the tip is in a portal, thus the tree does not tell it. */
const triggers = new WeakMap<Element, HTMLElement>()
export const setTriggerOf = (tip: Element, trigger: HTMLElement): void => void triggers.set(tip, trigger)

/**
 * The nearest trigger at an event, or the trigger of the tip at the event. The path of the event goes out of each shadow root.
 * A trigger can be in one, and an icon in a trigger can have its own.
 */
function triggerOf(event: Event): Element | null {
  const near = event.composedPath().find((node) => (node as Partial<Element>).matches?.(`[${TIP}], [data-mono="tooltip"]`)) as Element | undefined
  return (near && triggers.get(near)) ?? near ?? null
}

/** tooltip/hover-only: a device with hover. An environment with no media queries counts as one. */
const hasHover = (trigger: Element): boolean => trigger.ownerDocument.defaultView?.matchMedia?.('(hover: hover)').matches ?? true

/** tooltip/press: the popup of the trigger is open. The tip would cover it, or it would tell what the popup already shows. */
export const showsPopup = (trigger: Element): boolean => trigger.getAttribute('aria-expanded') === 'true' && trigger.hasAttribute('aria-haspopup')

/** The time of the pointer or of the focus on one trigger. A tip that the user hides comes again only in a new stay. */
interface Stay {
  trigger: HTMLElement
  send: Dispatch<TipAction>
  end?: AbortController
  wait?: ReturnType<typeof setTimeout>
}
const stays: { [cause in Cause]?: Stay } = {}

function show(cause: Cause, { trigger, send }: Stay): void {
  if (showsPopup(trigger)) return
  for (const stay of Object.values(stays)) {
    if (stay.trigger === trigger) clearTimeout(stay.wait)
    // tooltip/delay: one tip at a time. Two tips can cover each other.
    else stay.send({ type: 'hide' })
  }
  send({ type: 'show', trigger, cause })
}

type Listen = <K extends keyof DocumentEventMap>(type: K, listener: (event: DocumentEventMap[K]) => void) => void

/** Listens to the page of a trigger. An event between two elements of a shadow root does not go to the document. */
function listenAt(trigger: HTMLElement, { signal }: AbortController): Listen {
  const places = new Set<Node>([trigger.ownerDocument, trigger.getRootNode()])
  return (type, listener) => {
    for (const place of places) place.addEventListener(type, listener as EventListener, { capture: true, signal })
  }
}

/** A list of the browser that shows more than one option. */
const LIST = 'select[multiple], select[size]:not([size="0"], [size="1"])'

/** The work that waits for the end of a press, for each trigger with such a list that is pressed now. */
const presses = new WeakMap<HTMLElement, (() => void)[]>()

/**
 * tooltip/press: a list of the browser shows the pressed option, and tells it to the app at the release. A render of the trigger
 * before that takes the option back. Thus the end of the press comes first. For a finger, the focus comes after this end.
 */
export function startPress(trigger: HTMLElement): void {
  if (presses.has(trigger) || (!trigger.matches(LIST) && !trigger.querySelector(LIST))) return
  const waiting: (() => void)[] = []
  presses.set(trigger, waiting)
  const end = new AbortController()
  const release = () => {
    end.abort()
    presses.delete(trigger)
    setTimeout(() => {
      for (const run of waiting) run()
    })
  }
  // The menu of the system can end a press with no pointerup.
  for (const type of ['pointerup', 'pointercancel', 'contextmenu']) trigger.ownerDocument.addEventListener(type, release, { capture: true, signal: end.signal })
}

/** Runs after the press on the trigger, or at once when no such press is in progress. */
export function afterPress(trigger: HTMLElement, run: () => void, signal: AbortSignal): void {
  const next = () => signal.aborted || run()
  const waiting = presses.get(trigger)
  if (waiting) waiting.push(next)
  else next()
}

/** tooltip/press: a press on the trigger hides its tip. */
function hideAtPress(stay: Stay, on: Listen): void {
  const press = (event: Event, hide: () => void) => {
    if (!event.composedPath().includes(stay.trigger)) return
    clearTimeout(stay.wait)
    hide()
  }
  const hide = () => stay.send({ type: 'hide' })
  on('pointerdown', (event) =>
    press(event, () => {
      startPress(stay.trigger)
      hide()
    }),
  )
  // A press with the keyboard is a click with no pointer. At a click, a checkbox of the browser already has its new state. A
  // render before the handler of the app would take this state back, and the press would be lost.
  on('click', (event) => press(event, () => setTimeout(hide)))
}

/** The tip that the app shows at the first render. Call the result when the trigger goes away: then its page can go out of the memory. */
export function showFirst(trigger: HTMLElement, send: Dispatch<TipAction>): (() => void) | undefined {
  if (!hasHover(trigger)) return
  const end = new AbortController()
  const stay: Stay = { trigger, send, end }
  show('app', stay)
  stays.app = stay
  // The focus can be on the trigger from the start, for example with autoFocus. Then no stay of the focus sees the press.
  hideAtPress(stay, listenAt(trigger, end))
  return () => {
    end.abort()
    if (stays.app === stay) delete stays.app
  }
}

function leave(cause: 'pointer' | 'focus'): void {
  const stay = stays[cause]
  if (!stay) return
  delete stays[cause]
  clearTimeout(stay.wait)
  stay.end?.abort()
  stay.send({ type: 'hide', cause })
}

function arrive(cause: 'pointer' | 'focus', trigger: HTMLElement, send: Dispatch<TipAction>): void {
  leave(cause)
  const end = new AbortController()
  const stay: Stay = { trigger, send, end }
  stays[cause] = stay
  const on = listenAt(trigger, end)
  hideAtPress(stay, on)
  if (cause === 'focus') {
    on('focusout', (event) => trigger.contains(event.relatedTarget as Node | null) || leave(cause))
    show(cause, stay)
    return
  }
  // tooltip/stay: the pointer can go onto the tip. It leaves when it goes onto a different element or out of the window.
  on('pointerover', (event) => triggerOf(event) === trigger || leave(cause))
  on('pointerout', (event) => event.relatedTarget || leave(cause))
  stay.wait = setTimeout(() => show(cause, stay), durationTooltipDelay)
}

/** The keys that move the focus. A script can also move it, for example after Enter or Escape: then no tip shows. */
const MOVES = /^(Tab|Home|End|Arrow|Page|F\d)/

/** The trigger that had the focus when a key went down: this key, and each other key until the blur, did not move the focus to it. */
let held: Element | null = null

/** The handlers of a trigger. A press on a disabled button calls no handler of Base UI, but it calls the capture handlers. */
export const tipTrigger = (send: Dispatch<TipAction>, when: (trigger: HTMLElement) => boolean = () => true) => ({
  onPointerOver(event: PointerEvent<HTMLElement>) {
    const trigger = event.currentTarget
    // The icon can change below the pointer: then the pointer comes again, but it did not leave.
    if (triggerOf(event.nativeEvent) !== trigger || stays.pointer?.trigger === trigger) return
    // A finger has no hover. During a drag, the pointer only goes across.
    if (event.pointerType !== 'touch' && !event.buttons && hasHover(trigger) && when(trigger)) arrive('pointer', trigger, send)
  },
  onKeyDownCapture(event: KeyboardEvent<HTMLElement>) {
    if (!event.repeat && triggerOf(event.nativeEvent) === event.currentTarget) held = event.currentTarget
  },
  onKeyUpCapture(event: KeyboardEvent<HTMLElement>) {
    const trigger = event.currentTarget
    if (triggerOf(event.nativeEvent) !== trigger) return
    if (held !== trigger && MOVES.test(event.key) && hasHover(trigger) && when(trigger)) arrive('focus', trigger, send)
  },
  onBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) held = null
  },
})
