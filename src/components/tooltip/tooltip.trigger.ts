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

/** The trigger that contains an element, or the trigger of the tip that contains it. */
function triggerOf(target: EventTarget | null): Element | null {
  const near = (target as Element | null)?.closest?.(`[${TIP}], [data-mono="tooltip"]`) ?? null
  return (near && triggers.get(near)) ?? near
}

/** tooltip/hover-only: a device with hover. An environment with no media queries counts as one. */
const hasHover = (trigger: Element): boolean => trigger.ownerDocument.defaultView?.matchMedia?.('(hover: hover)').matches ?? true

/** The time of the pointer or of the focus on one trigger. A tip that the user hides comes again only in a new stay. */
interface Stay {
  trigger: HTMLElement
  send: Dispatch<TipAction>
  end?: AbortController
  wait?: ReturnType<typeof setTimeout>
}
const stays: { [cause in Cause]?: Stay } = {}

function show(cause: Cause, { trigger, send }: Stay): void {
  // tooltip/press: the popup of the trigger is open. The tip would cover it, or it would tell what the popup already shows.
  if (trigger.getAttribute('aria-expanded') === 'true' && trigger.hasAttribute('aria-haspopup')) return
  for (const stay of Object.values(stays)) {
    if (stay.trigger === trigger) clearTimeout(stay.wait)
    // tooltip/delay: one tip at a time. Two tips can cover each other.
    else stay.send({ type: 'hide' })
  }
  send({ type: 'show', trigger, cause })
}

/** The tip that the app shows at the first render. */
export function showFirst(trigger: HTMLElement, send: Dispatch<TipAction>): void {
  if (!hasHover(trigger)) return
  const stay = { trigger, send }
  show('app', stay)
  stays.app = stay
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
  const on = <K extends keyof DocumentEventMap>(type: K, listener: (event: DocumentEventMap[K]) => void) =>
    trigger.ownerDocument.addEventListener(type, listener, { capture: true, signal: end.signal })
  // tooltip/press: also a press with the keyboard, which is a click with no pointer.
  const press = (event: Event) => {
    if (!trigger.contains(event.target as Node)) return
    clearTimeout(stay.wait)
    send({ type: 'hide' })
  }
  on('pointerdown', press)
  on('click', press)
  if (cause === 'focus') {
    on('focusout', (event) => trigger.contains(event.relatedTarget as Node | null) || leave(cause))
    show(cause, stay)
    return
  }
  // tooltip/stay: the pointer can go onto the tip. It leaves when it goes onto a different element or out of the window.
  on('pointerover', (event) => triggerOf(event.target) === trigger || leave(cause))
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
    if (triggerOf(event.target) !== trigger || stays.pointer?.trigger === trigger) return
    // A finger has no hover. During a drag, the pointer only goes across.
    if (event.pointerType !== 'touch' && !event.buttons && hasHover(trigger) && when(trigger)) arrive('pointer', trigger, send)
  },
  onKeyDownCapture(event: KeyboardEvent<HTMLElement>) {
    if (!event.repeat && triggerOf(event.target) === event.currentTarget) held = event.currentTarget
  },
  onKeyUpCapture(event: KeyboardEvent<HTMLElement>) {
    const trigger = event.currentTarget
    if (triggerOf(event.target) !== trigger) return
    if (held !== trigger && MOVES.test(event.key) && hasHover(trigger) && when(trigger)) arrive('focus', trigger, send)
  },
  onBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) held = null
  },
})
