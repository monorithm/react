// The tip, and the hook that gives it to a trigger. The Tooltip uses it, and each button that has only an icon.
//
// It does not use the tooltip of Base UI. An icon button is in almost each component, thus its tip must be small, and it must
// cost nothing before it shows. The tooltip of Base UI adds more than 40 KB (gzip) to a button of 6 KB, and a store with
// listeners to each button, also on a phone that never shows a tip.
import { mergeProps } from '@base-ui/react/merge-props'
import { autoUpdate } from '@floating-ui/dom'
import { type ReactNode, useEffect, useEffectEvent, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useOverlayAxes } from '@monorithm/react/hooks/use-overlay-axes'
import { cx } from '@monorithm/react/lib/cx'
import { placeOf, type TooltipSide } from './tooltip.place'
import { afterPress, reduceTip, setTriggerOf, showsPopup, TIP, type Tip, type TipAction, tipTrigger } from './tooltip.trigger'
import { tooltipKeys, tooltipPositioner, tooltipTip } from './tooltip.variants'

export interface TipOptions {
  /** The text: a name or one short fact. With no text, there is no tip. */
  label?: string
  /** The key of the control (tooltip/keys). */
  keys?: string
  side?: TooltipSide
  /** The id of the tip, for the description of the trigger. The id of the keys is `${id}-keys`. */
  id?: string
  /** The tip shows only if this is true when the pointer or the focus comes, for example while the label is out of view. */
  when?: (trigger: HTMLElement) => boolean
}

/**
 * The element that gets the tip: the nearest surface that contains the trigger, or the body. A surface is the portal of an
 * overlay, a dialog or a popover of the browser, or the element that fills the screen. Thus a press on the tip is a press in that
 * surface, and the pointer can go onto the tip: the browser makes all other elements inert.
 */
export function portalOf(trigger: HTMLElement): Element {
  const surface = trigger.closest('[data-base-ui-portal], dialog, [popover]')
  const screen = trigger.ownerDocument.fullscreenElement
  return screen?.contains(trigger) && !(surface && screen.contains(surface)) ? screen : (surface ?? trigger.ownerDocument.body)
}

/** Gives the attributes for the trigger, and the tip. Render the tip next to the trigger: it is not in the layout, but in a portal. */
export function useTip({ label, keys, side = 'top', id, when }: TipOptions) {
  const [tip, send] = useReducer(reduceTip, null)
  /** True while the tip shows, from the start of its entrance to the start of its exit. */
  const open = tip !== null && !tip.leaving
  return {
    open,
    cause: tip?.cause,
    /** The control that the tip shows for. */
    at: tip?.trigger,
    send,
    // The mark also tells the parents that the tip shows, for example the controls on a photo that go away with the pointer.
    trigger: label ? { ...tipTrigger(send, when), [TIP]: open ? 'open' : '' } : {},
    node: tip && label ? createPortal(<TipSurface label={label} keys={keys} side={side} id={id} tip={tip} send={send} />, portalOf(tip.trigger)) : null,
  }
}

/**
 * The tip of a control that has only an icon: its name, or the reason of its disabled state (icon-button/tooltip). It gives the
 * attributes of the app (native) together with those of the tip. A Tooltip around the control replaces this tip, for example to
 * add a key. A title replaces it too, because the browser shows the title.
 */
export function useIconTip<Native extends { title?: string }>(label: string | undefined, native: Native, when?: TipOptions['when']): { native: Native; tip: ReactNode } {
  const { trigger, node } = useTip({ label: TIP in native || native.title ? undefined : label, when })
  return { native: mergeProps<'button'>(trigger, native) as Native, tip: node }
}

/** The text of the tip: the label and the key. */
export function TipText({ label, keys, id }: Pick<TipOptions, 'label' | 'keys' | 'id'>) {
  return (
    <>
      <span data-part="label">{label}</span>
      {keys ? (
        <>
          {/* The space divides the label and the key for assistive technology. */}{' '}
          <span id={id && `${id}-keys`} data-part="keys" className={tooltipKeys}>
            {keys}
          </span>
        </>
      ) : null}
    </>
  )
}

interface TipSurfaceProps extends Omit<TipOptions, 'when'> {
  side: TooltipSide
  tip: Tip
  send: (action: TipAction) => void
}

function TipSurface({ label, keys, side, id, tip: { trigger, cause, leaving }, send }: TipSurfaceProps) {
  const axes = useOverlayAxes(true, () => trigger)
  const box = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  /** The tip waits for a trigger that does not show yet. */
  const [waiting, setWaiting] = useState(false)

  // tooltip/position: React does not know the final side, because the attribute of the first render does not change.
  const place = useEffectEvent(() => {
    const window = trigger.ownerDocument.defaultView
    if (!box.current || !surface.current || !window) return
    // The component can give a new element to its control, for example when the window becomes narrow. It can also hide the
    // control, for example an action of a row when the pointer goes out of the row.
    const hidden = trigger.checkVisibility?.() === false
    // A tip that the app shows waits for its trigger, for example in a section that is not open.
    const waits = hidden && cause === 'app' && trigger.isConnected
    setWaiting(waits)
    if (!trigger.isConnected || (hidden && !waits)) return send({ type: 'hide' })
    box.current.style.visibility = waits ? 'hidden' : ''
    if (waits) return
    const { clientWidth, clientHeight } = trigger.ownerDocument.documentElement
    const { offsetLeft = 0, offsetTop = 0, width = clientWidth, height = clientHeight } = window.visualViewport ?? {}
    const to = placeOf(trigger.getBoundingClientRect(), box.current.getBoundingClientRect(), { left: offsetLeft, top: offsetTop, width, height }, side)
    box.current.dataset.side = to.side
    surface.current.dataset.side = to.side
    // tooltip/press: a press on a tip that covers its trigger is for the trigger.
    box.current.style.pointerEvents = to.covers ? 'none' : ''
    // On a full pixel of the screen, the text is sharp. The property zoom of the page also changes the values of the style.
    const zoom = box.current.currentCSSZoom ?? 1
    const sharp = (value: number) => `${Math.round(value * window.devicePixelRatio) / window.devicePixelRatio / zoom}px`
    box.current.style.translate = `${sharp(to.left)} ${sharp(to.top)}`
  })

  useLayoutEffect(() => {
    const element = box.current
    const text = surface.current
    const window = trigger.ownerDocument.defaultView
    if (!element || !text || !window) return
    setTriggerOf(element, trigger)
    // tooltip/motion: the entrance starts in the first frame. The start style comes first: the next lines can make the browser
    // calculate the style, and the fade would then start from the end.
    text.dataset.startingStyle = ''
    const start = window.requestAnimationFrame(() => delete text.dataset.startingStyle)
    // tooltip/layer: the top layer of the browser is above a dialog, a toast, and an element in full screen. A test environment
    // can know the attribute and not the method: it would hide the tip.
    if (element.showPopover) {
      element.popover = 'manual'
      element.showPopover()
    }
    // The observers of autoUpdate do not see a move after which the same part of the trigger is in view, for example at the edge
    // of a list. At a scroll, the app can also move the trigger itself, for example in the header of a table. Thus the tip follows
    // one frame later, when the handlers of the app are done.
    let next = 0
    const follow = () => {
      window.cancelAnimationFrame(next)
      next = window.requestAnimationFrame(() => place())
    }
    const end = new AbortController()
    // The end of a transition in a shadow root does not go to the document.
    for (const tree of new Set<Node>([trigger.ownerDocument, trigger.getRootNode()]))
      for (const type of ['scroll', 'transitionend', 'animationend']) tree.addEventListener(type, follow, { capture: true, signal: end.signal })
    const page = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(follow)
    page?.observe(trigger.ownerDocument.body)
    // tooltip/press: a key can open the popup of the trigger while the pointer stays on the trigger.
    const popup = new MutationObserver(() => showsPopup(trigger) && send({ type: 'hide' }))
    popup.observe(trigger, { attributeFilter: ['aria-expanded'] })
    return () => {
      window.cancelAnimationFrame(start)
      window.cancelAnimationFrame(next)
      end.abort()
      page?.disconnect()
      popup.disconnect()
      element.hidePopover?.()
    }
  }, [trigger, send])
  // The tip follows its trigger: a scroll, a resize, an animation, or new content can move it. The observers do not see the moves
  // of a trigger that had no size at their start: they start again when the wait ends.
  useLayoutEffect(() => (box.current ? autoUpdate(trigger, box.current, () => place()) : undefined), [trigger, waiting])
  // After each render: the text, the density, or the language can change the size.
  useLayoutEffect(() => place())

  // tooltip/focus: the user can scroll the page while the focus stays. The tip goes away together with its trigger. A tip that
  // the app shows can start out of view: until its trigger comes into view, Escape is not for the tip.
  const inView = useRef(true)
  useEffect(() => {
    if (cause === 'pointer' || typeof IntersectionObserver === 'undefined') return
    let seen = false
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.at(-1)?.isIntersecting === true
      if (seen && !visible) send({ type: 'hide' })
      seen ||= visible
      inView.current = visible
    })
    observer.observe(trigger)
    return () => {
      observer.disconnect()
      inView.current = true
    }
  }, [trigger, cause, send])

  // tooltip/escape: Escape hides only the tip. The focus can be in a field of a dialog while the pointer is on the trigger: the
  // tip takes the key before the dialog gets it. With an input method, Escape stops the composition of the text.
  useEffect(() => {
    const window = trigger.ownerDocument.defaultView
    if (leaving || !window) return
    const end = new AbortController()
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || !inView.current) return
      event.preventDefault()
      event.stopPropagation()
      send({ type: 'hide' })
    }
    window.addEventListener('keydown', escape, { capture: true, signal: end.signal })
    return () => end.abort()
  }, [trigger, leaving, send])

  // tooltip/motion: the tip goes out of the page after its exit.
  useLayoutEffect(() => {
    if (!leaving) return
    const end = new AbortController()
    const gone = () => send({ type: 'gone' })
    const moves = surface.current?.getAnimations?.() ?? []
    if (moves.length) void Promise.allSettled(moves.map((move) => move.finished)).then(() => afterPress(trigger, gone, end.signal))
    else gone()
    return () => end.abort()
  }, [trigger, leaving, send])

  return (
    <div
      ref={box}
      data-mono="tooltip"
      // A modal surface of Base UI hides all other elements from assistive technology. It does not hide a portal in its portal.
      data-base-ui-portal=""
      data-theme={axes.theme}
      data-density={axes.density}
      data-motion={axes.motion}
      data-side={side}
      lang={axes.lang}
      dir={axes.dir}
      className={cx(tooltipPositioner, axes.layer)}
      // For React, the tip is in the parents of its trigger. A press on it is not a press on them, for example on a card or on a
      // video. The focus stays where it is.
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => {
        event.stopPropagation()
        event.preventDefault()
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <div ref={surface} id={id} role="tooltip" data-part="tip" data-side={side} data-ending-style={leaving ? '' : undefined} className={tooltipTip}>
        <TipText label={label} keys={keys} id={id} />
      </div>
    </div>
  )
}
