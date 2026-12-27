// The Bottom sheet of the language (contract: ir/contracts/bottom-sheet.json). Base UI Dialog gives the behavior and the
// accessibility of the modal sheet: the dialog role, the focus trap, Escape, the press on the scrim, the scroll lock of
// the page, and the focus return. The Base UI Drawer has a different velocity and a release with a fixed curve, thus
// the drag of the language is in bottom-sheet.drag.ts. The persistent sheet is a region with a name.
// The tokens and the geometry of the contract give the look (bottom-sheet.variants.ts, components.css).
import { Dialog } from '@base-ui/react/dialog'
import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefCallback,
  type RefObject,
  type WheelEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { useReturnFocus } from '../dialog/dialog.focus'
import { IconButton } from '../icon-button/icon-button'
import { SheetDrag, type SheetHost } from './bottom-sheet.drag'
import { useBackEntry } from './bottom-sheet.history'
import { useSideSpace } from './bottom-sheet.space'
import { type BottomSheetSnap, type SheetMeasure, snapPoints, stepFrom } from './bottom-sheet.snap'
import { SheetSurface } from './bottom-sheet.surface'
import { sheetBottom, sheetLow, sheetScrim, sheetSide, sheetTitle } from './bottom-sheet.variants'
import { cx } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { prefersReducedMotion } from '@monorithm/react/lib/reduced-motion'
import { TriggerElement } from '@monorithm/react/lib/trigger-element'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useOverlayAxes } from '@monorithm/react/hooks/use-overlay-axes'
import { IconClose } from '@monorithm/react/icons'

export type { BottomSheetSnap } from './bottom-sheet.snap'

/**
 * The container. auto: a window less than 768 px wide shows a bottom sheet; from 768 px, a side sheet (bottom-sheet/web).
 * The value 768 is the breakpoint of a tablet. The page behind a side sheet continues to operate, thus the sheet must not
 * cover it: the AppShell makes the space. A page with no AppShell makes it with the class pe-[var(--bottom-sheet-side,0px)].
 */
export type BottomSheetLayout = 'auto' | 'bottom' | 'side'

interface CommonProps {
  /** The name of the sheet, in the header. "Comments" (bottom-sheet/name). */
  title: ReactNode
  /** The number of items, after the title, in the muted text color. */
  count?: ReactNode
  /** The content: a list or a form. It scrolls only at Full (bottom-sheet/scroll-at-full). */
  children?: ReactNode
  /** An input or one primary button at the bottom edge of the screen (bottom-sheet/footer). */
  footer?: ReactNode
  /** The snap point of a controlled sheet. With no value, the sheet opens at `defaultSnap`. */
  snap?: BottomSheetSnap
  /**
   * The snap point at the open. The default is `half`. Use `full` if the user must see all the content, for example the
   * options of a product: a sheet is never higher than its content (bottom-sheet/snap-only, bottom-sheet/short-content).
   */
  defaultSnap?: BottomSheetSnap
  /** Called when a release, a key, the wheel, or an input selects a different snap point. */
  onSnapChange?: (snap: BottomSheetSnap) => void
  layout?: BottomSheetLayout
  /** The name of the handle. The default is "Resize the sheet" (bottom-sheet/handle-role). */
  resizeLabel?: string
  /** The id of the sheet. The data attributes and aria-describedby also go to the sheet. */
  id?: string
  /** The classes of the sheet. */
  className?: string
  'aria-describedby'?: string
  /** The sheet: the dialog, or the region of a persistent sheet. */
  ref?: Ref<HTMLElement>
}

export interface BottomSheetModalProps extends CommonProps {
  /** A short task on top of the screen: comments, filters, or the options of a product (bottom-sheet/use). */
  variant?: 'modal'
  open?: boolean
  defaultOpen?: boolean
  /**
   * Called when the sheet opens or closes. The moments open and close come first (bottom-sheet/moment-open-close). If a
   * controlled sheet stays open, for example to ask about a change that is not saved, it goes back to its snap point.
   */
  onOpenChange?: (open: boolean) => void
  /**
   * The control that opens the sheet: a button element that accepts the props of the trigger. It tells assistive
   * technology if the sheet is open (bottom-sheet/trigger-state).
   */
  trigger?: ReactElement
  /**
   * The control that gets the focus at the open, for example the search field of a list. The default is the title: a focus
   * in a field opens the keyboard of the phone (bottom-sheet/focus-open).
   */
  initialFocus?: RefObject<HTMLElement | null>
  /** The name of the close button. The default is "Close". */
  closeLabel?: string
  /**
   * false: the sheet adds no history entry, thus the Back button does not close it (bottom-sheet/web-back). With an entry, a
   * history.back() of the app also closes the open sheet first.
   *
   * Use false for a sheet that asks the question of a guard, for example of useBlocker in React Router: "Leave the form?". The router
   * is in the middle of a step then. A new entry stops this step, and it removes the page of the form from the history.
   *
   * The router does not get the step back that closes a sheet. In Chrome, this is true only if this package starts before the router.
   * Thus import '@monorithm/react/preroute' in the first line of the file that starts the app. In Next.js, this file is
   * instrumentation-client.ts. If the router starts first, a guard asks the user one time more. In Next.js and React Router, a button
   * that closes the sheet and opens a page then does not open the page if it loads for more than 500 ms.
   */
  history?: boolean
  /** The element of the portal. The default is the body. */
  portalContainer?: HTMLElement | null
}

export interface BottomSheetPersistentProps extends CommonProps {
  /** A sheet on top of a map or a list of results. It never closes and has no scrim (bottom-sheet/use). */
  variant: 'persistent'
  open?: never
  defaultOpen?: never
  onOpenChange?: never
  trigger?: never
  initialFocus?: never
  closeLabel?: never
  history?: never
  portalContainer?: never
}

export type BottomSheetProps = BottomSheetModalProps | BottomSheetPersistentProps

/** bottom-sheet/web: the side layout from the breakpoint of a tablet. */
function useSide(layout: BottomSheetLayout): boolean {
  const wide = useMediaQuery(media.fromTablet)
  return layout === 'side' || (layout === 'auto' && wide)
}

/** The height of the virtual keyboard: the part of the window that the visual viewport does not show. */
function keyboardInset(): number {
  const vv = typeof window === 'undefined' ? undefined : window.visualViewport
  if (!vv) return 0
  // A page that the user makes larger with two fingers also has a small visual viewport, but no keyboard.
  const hidden = vv.scale > 1 ? window.innerHeight - vv.height * vv.scale : window.innerHeight - vv.height - vv.offsetTop
  return hidden > 1 ? Math.round(hidden) : 0
}

type Measure = SheetMeasure & { kb: number }

/** The values that give the snap points, from the layout and from the custom properties of the language. */
function measureOf(sheet: HTMLElement, content: HTMLElement | null, inner: HTMLElement | null): Measure | null {
  const css = getComputedStyle(sheet)
  const num = (name: string) => Number.parseFloat(css.getPropertyValue(name))
  const ratio = num('--mono-ratio-sheet-half')
  const peek = num('--mono-size-sheet-peek')
  const gap = num('--mono-size-sheet-gap')
  if (![ratio, peek, gap].every(Number.isFinite)) return null
  const viewport = window.innerHeight
  const kb = keyboardInset()
  const height = sheet.offsetHeight
  // The sheet is as high as Full less the keyboard of the last render: a new keyboard comes with the next render. With no
  // layout (a test document), Full is the viewport less the gap.
  const full = height > 0 ? height + (Number.parseFloat(sheet.style.getPropertyValue('--sheet-kb')) || 0) : viewport - gap
  // bottom-sheet/short-content: the height of the sheet with all its content. The scroll height of the content is never
  // less than its box, thus the height comes from the element in it.
  const natural = height > 0 && content && inner && inner.offsetHeight > 0 ? height - content.clientHeight + inner.offsetHeight : 0
  return { viewport, full, ratio, peek, natural, kb }
}

const same = (a: Measure | null, b: Measure | null) =>
  a === b || (!!a && !!b && (Object.keys(a) as (keyof Measure)[]).every((k) => Math.abs(a[k] - b[k]) < 0.5))

/** The input types that do not open a keyboard. */
const NO_KEYBOARD = new Set(['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'])

const opensKeyboard = (el: EventTarget | null): boolean =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && !NO_KEYBOARD.has(el.type)) ||
  (el instanceof HTMLElement && el.isContentEditable)

/** Safari on a phone or a tablet. */
const isTouchSafari = (): boolean => typeof CSS !== 'undefined' && !!CSS.supports?.('-webkit-touch-callout', 'none')

/** The fields that are above the window at this moment. */
const held = new WeakSet<HTMLElement>()

/**
 * bottom-sheet/focus-field: at the focus of a field, Safari on a phone moves the window up by the distance that the field
 * needs at that moment. The sheet goes to Full at the same time. The two moves together put the field above the window, out
 * of view. Safari does not move the window for a field that is above it. Thus the field is there for one frame, and the sheet
 * alone makes the space for the keyboard. The field comes back after that frame, not in it: when the user goes to the field with
 * an arrow above the keyboard, Safari reads the position at the end of the frame.
 */
function holdWindow(field: HTMLElement, done: () => void) {
  if (held.has(field)) return
  const { translate } = field.style
  held.add(field)
  field.style.translate = '0 -200vh'
  requestAnimationFrame(() =>
    setTimeout(() => {
      held.delete(field)
      field.style.translate = translate
      done()
    }),
  )
}

/**
 * bottom-sheet/focus-field: above the keyboard, the field goes to the middle of the content. Thus its label is in view, and also
 * the next field: the arrows above the keyboard of Safari go only to a field that is in view.
 */
function toMiddle(field: HTMLElement, content: HTMLElement) {
  if (held.has(field)) return
  field.scrollIntoView?.({ block: 'nearest' })
  const [box, view] = [field.getBoundingClientRect(), content.getBoundingClientRect()]
  if (box.height < view.height / 2) content.scrollTop += (box.top + box.bottom - view.top - view.bottom) / 2
}

/**
 * bottom-sheet/overlay: React also sends the events of a list or a menu that opened from the sheet. These overlays are not
 * in the element of the sheet, and their events do not move it.
 */
const isIn = (event: { currentTarget: Element; target: EventTarget }): boolean => event.currentTarget.contains(event.target as Node)

/** bottom-sheet/focus-view: the height of the sheet that shows this control of the content above the footer. */
function heightOf(control: Element, content: HTMLElement | null): number {
  if (!content?.contains(control)) return 0
  const sheet = content.parentElement as HTMLElement
  const footer = content.nextElementSibling as HTMLElement | null
  return control.getBoundingClientRect().bottom - sheet.getBoundingClientRect().top + (footer?.offsetHeight ?? 0)
}

interface SheetOptions {
  variant: 'modal' | 'persistent'
  open: boolean
  layout: 'bottom' | 'side'
  snap?: BottomSheetSnap
  defaultSnap: BottomSheetSnap
  onSnapChange?: (snap: BottomSheetSnap) => void
  /** Closes a modal sheet: the down arrow at Half. */
  close: () => void
  /** A release closes the sheet: the moment close at the release. */
  dragClose: () => void
  /** The sheet stays open after dragClose. */
  stay: () => void
  /** The ref of the app. */
  ref?: Ref<HTMLElement>
  title: RefObject<HTMLHeadingElement | null>
}

/** The state, the measure, and the drag of one sheet. */
function useSheet(o: SheetOptions) {
  const emit = useMoment('bottom-sheet')
  const sheetRef = useRef<HTMLElement | null>(null)
  const [sheetEl, setSheetEl] = useState<HTMLElement | null>(null)
  const appRef = o.ref
  const setSheet = useCallback<RefCallback<HTMLElement>>(
    (el) => {
      if (!el) return
      const takeBack = giveRef(appRef, el)
      sheetRef.current = el
      setSheetEl(el)
      return () => {
        takeBack()
        sheetRef.current = null
        setSheetEl(null)
      }
    },
    [appRef],
  )
  // bottom-sheet/layout-focus: a side sheet has no handle. When the handle goes away with the focus, the title gets it.
  const title = o.title
  const handleRef = useCallback(
    (handle: HTMLButtonElement) => () => {
      if (handle.ownerDocument.activeElement === handle) queueMicrotask(() => title.current?.focus({ preventScroll: true }))
    },
    [title],
  )
  const contentRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const { defaultSnap } = o
  const [snapState, setSnapState] = useState(defaultSnap)
  const snap = o.snap ?? snapState
  const [measure, setMeasure] = useState<Measure | null>(null)
  const bottom = o.layout === 'bottom'
  const points = useMemo(() => (measure && bottom ? snapPoints(o.variant, measure) : []), [measure, bottom, o.variant])
  const point = points.find((p) => p.name === snap) ?? points[0]
  const current = point?.name ?? snap
  const kb = bottom ? (measure?.kb ?? 0) : 0
  // bottom-sheet/lines: a part of the content is out of view.
  const cut = !!measure && measure.natural + kb > (bottom ? (point?.x ?? 0) : measure.full) + 0.5

  // The measure: at the mount, at a resize of the window or of the visual viewport (the keyboard), and at a change of
  // the height of the content.
  const atBottom = useRef(false)
  useLayoutEffect(() => {
    if (!sheetEl) return
    const read = () => {
      const content = contentRef.current
      if (content) atBottom.current = content.scrollHeight > content.clientHeight && content.scrollTop + content.clientHeight >= content.scrollHeight - 1
      const next = measureOf(sheetEl, content, innerRef.current)
      setMeasure((prev) => (same(prev, next) ? prev : next))
    }
    read()
    window.addEventListener('resize', read)
    window.visualViewport?.addEventListener('resize', read)
    // Safari on a phone can move the visual viewport after the resize. The space for the keyboard then changes.
    window.visualViewport?.addEventListener('scroll', read)
    // The box of the content changes with the header and the footer, for example when an input in the footer grows.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null
    for (const el of [innerRef.current, contentRef.current]) if (el) observer?.observe(el)
    return () => {
      window.removeEventListener('resize', read)
      window.visualViewport?.removeEventListener('resize', read)
      window.visualViewport?.removeEventListener('scroll', read)
      observer?.disconnect()
    }
  }, [sheetEl, bottom])

  // bottom-sheet/keyboard-order: the content becomes shorter and keeps the latest item in view.
  useLayoutEffect(() => {
    const content = contentRef.current
    if (!content || !kb) return
    const focused = document.activeElement
    if (focused instanceof HTMLElement && content.contains(focused)) toMiddle(focused, content)
    else if (atBottom.current) content.scrollTop = content.scrollHeight
  }, [kb])

  // bottom-sheet/snap-only: the sheet opens at Half, or at the snap point of the app.
  const wasOpen = useRef(false)
  useLayoutEffect(() => {
    if (o.open && !wasOpen.current && o.snap === undefined) setSnapState(defaultSnap)
    wasOpen.current = o.open
  }, [o.open, o.snap, defaultSnap])

  // The snap point that the engine or the prop selected last.
  const target = useRef<BottomSheetSnap>(snap)
  const select = (name: BottomSheetSnap) => {
    target.current = name
    if (o.snap === undefined) setSnapState(name)
    if (name !== current) o.onSnapChange?.(name)
  }

  const host: SheetHost = {
    sheet: () => sheetRef.current,
    content: () => contentRef.current,
    // The sheet is translated down by the height of Full on the screen less its position.
    shown: () => (measure?.full ?? Number.NaN) - Number.parseFloat(getComputedStyle(sheetRef.current as HTMLElement).translate.split(' ')[1] ?? ''),
    points: () => points,
    snap: () => current,
    closable: () => o.variant === 'modal',
    enabled: () => o.open && bottom && points.length > 0,
    reduced: () => prefersReducedMotion(sheetRef.current),
    slop: () => {
      const el = sheetRef.current
      return (el && Number.parseFloat(getComputedStyle(el).getPropertyValue('--mono-bottom-sheet-drag-slop'))) || 0
    },
    paint: (x) => {
      const el = sheetRef.current
      const scrim = scrimRef.current
      if (x === null) {
        el?.style.removeProperty('--sheet-drag')
        el?.removeAttribute('data-moving')
        scrim?.style.removeProperty('opacity')
        scrim?.removeAttribute('data-moving')
        return
      }
      el?.style.setProperty('--sheet-drag', `${x}px`)
      el?.setAttribute('data-moving', '')
      // bottom-sheet/scrim: the opacity follows the position: 0 when closed, the full scrim color at Half and at Full.
      const low = points[0]?.x
      if (scrim && low) {
        scrim.style.opacity = String(Math.min(1, Math.max(0, x / low)))
        scrim.setAttribute('data-moving', '')
      }
    },
    dragStart: () => emit('drag-start'),
    threshold: (on) => emit('threshold', on ? 'on' : 'off'),
    select,
    contact: () => emit('snap'),
    closeStart: o.dragClose,
    closeEnd: () => {
      flushSync(o.close)
      return !hostRef.current.enabled()
    },
    stay: o.stay,
  }
  const hostRef = useRef(host)
  hostRef.current = host
  const engineRef = useRef<SheetDrag | null>(null)
  if (!engineRef.current) engineRef.current = new SheetDrag(() => hostRef.current)
  const engine = engineRef.current
  useEffect(() => () => engine.reset(), [engine])
  useEffect(() => {
    if (!o.open) engine.reset()
  }, [o.open, engine])

  // A controlled sheet: a new value of the prop moves the sheet from the position of the last render.
  const lastRest = useRef<number | undefined>(undefined)
  useLayoutEffect(() => {
    if (o.snap !== undefined && target.current !== o.snap) {
      target.current = o.snap
      engine.goTo(o.snap, { notify: false, from: lastRest.current })
    }
    lastRest.current = point?.x
  })

  const style = {
    '--sheet-rest': point ? `${point.x}px` : undefined,
    '--sheet-low': points[0] ? `${points[0].x}px` : undefined,
    '--sheet-kb': kb ? `${kb}px` : undefined,
  } as CSSProperties

  return {
    element: sheetRef,
    setSheet,
    scrimRef,
    current,
    /** The state of the sheet for its look: the keyboard, a content that scrolls, and a content that is not fully in view. */
    data: {
      'data-snap': current,
      'data-keyboard': kb > 0 ? '' : undefined,
      'data-scrolls': point && point === points.at(-1) ? '' : undefined,
      'data-cut': cut ? '' : undefined,
    },
    style,
    /** bottom-sheet/wheel: at Half, a scroll with a mouse wheel or a trackpad moves the sheet to Full. */
    onWheel: (event: WheelEvent<HTMLElement>) => {
      if (!isIn(event) || !bottom || event.deltaY <= 0 || current === 'full' || engine.busy || !point) return
      const next = stepFrom(points, point.x, 1)
      if (next) engine.goTo(next.name)
    },
    /**
     * bottom-sheet/input-focus: when an input gets the focus, the sheet goes to Full. bottom-sheet/focus-view: when the
     * keyboard gives the focus to a control that is out of view, the sheet goes to the first snap point that shows it.
     */
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (!isIn(event) || !bottom || !point) return
      const field = event.target
      if (opensKeyboard(field) && isTouchSafari())
        // With the keyboard open, the height of the content does not change. Thus the field comes into view here.
        holdWindow(field, () => {
          if (keyboardInset() && contentRef.current?.contains(field)) toMiddle(field, contentRef.current)
        })
      const need = opensKeyboard(event.target) ? Infinity : event.target.matches(':focus-visible') ? heightOf(event.target, contentRef.current) + kb : 0
      if (need <= point.x + 0.5) return
      const next = points.find((p) => p.x >= need) ?? points.at(-1)
      if (next && next.x > point.x) engine.goTo(next.name)
    },
    surface: {
      handleRef,
      contentRef,
      innerRef,
      onPointerDown: engine.pointerDown,
      onClickCapture: engine.clickCapture,
      /** bottom-sheet/handle-keys: Enter (and a press) changes the sheet between Half and Full. */
      onHandleClick: () => {
        const to: BottomSheetSnap = current === 'full' ? 'half' : 'full'
        if (points.some((p) => p.name === to)) engine.goTo(to)
      },
      /** bottom-sheet/handle-keys: the arrows move to the next snap point. At Half, the down arrow closes a modal sheet. */
      onHandleKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        if (!point) return
        // The step starts at the snap point of the state, also during a motion to it.
        const next = stepFrom(points, point.x, event.key === 'ArrowUp' ? 1 : -1)
        if (next) engine.goTo(next.name)
        else if (event.key === 'ArrowDown' && o.variant === 'modal') o.close()
      },
    },
  }
}

function ModalSheet({
  variant: _variant,
  title,
  count,
  children,
  footer,
  snap,
  defaultSnap = 'half',
  onSnapChange,
  layout: ownLayout = 'auto',
  resizeLabel = 'Resize the sheet',
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  trigger,
  initialFocus,
  closeLabel = 'Close',
  history = true,
  portalContainer,
  id,
  className,
  ref,
  // The id, aria-describedby, and the data attributes go to the sheet.
  ...native
}: BottomSheetModalProps) {
  const emit = useMoment('bottom-sheet')
  const [openState, setOpenState] = useState(defaultOpen)
  const controlled = openProp !== undefined
  const open = openProp ?? openState
  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setOpenState(next)
      onOpenChange?.(next)
    },
    [controlled, onOpenChange],
  )

  // bottom-sheet/moment-open-close: open at the first frame of the entrance, close at the first frame of the exit. A
  // release that closes the sheet emitted close at the release.
  const dragClosed = useRef(false)
  const wasOpen = useRef(false)
  useLayoutEffect(() => {
    if (open && !wasOpen.current) emit('open')
    if (!open && wasOpen.current && !dragClosed.current) emit('close')
    if (!open) dragClosed.current = false
    wasOpen.current = open
  }, [open, emit])

  const anchor = useRef<HTMLSpanElement>(null)
  // bottom-sheet/axes: the portal is not in the place of the sheet, thus it copies the axes of that place.
  const axes = useOverlayAxes(open, () => anchor.current)

  const side = useSide(ownLayout)
  const layout = side ? 'side' : 'bottom'
  useBackEntry(open && history, () => setOpen(false))
  useSideSpace(open && side && !portalContainer)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const sheet = useSheet({
    variant: 'modal',
    open,
    layout,
    snap,
    defaultSnap,
    onSnapChange,
    ref,
    title: titleRef,
    close: () => setOpen(false),
    dragClose: () => {
      dragClosed.current = true
      emit('close')
    },
    stay: () => {
      dragClosed.current = false
    },
  })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const { finalFocus } = useReturnFocus(open, sheet.element, triggerRef)

  return (
    // bottom-sheet/side-sheet: a side sheet has no scrim, and the page behind it continues to operate.
    <Dialog.Root open={open} onOpenChange={(next) => setOpen(next)} modal={!side} disablePointerDismissal={side}>
      {trigger ? <Dialog.Trigger ref={triggerRef} render={<TriggerElement element={trigger} />} /> : null}
      <span ref={anchor} hidden />
      <Dialog.Portal
        container={portalContainer ?? undefined}
        data-theme={axes.theme}
        data-density={axes.density}
        data-motion={axes.motion}
        lang={axes.lang}
        dir={axes.dir}
      >
        {/* forceRender: a sheet that opens from a different overlay has its scrim too. A press on it closes only this sheet. */}
        {side ? null : <Dialog.Backdrop forceRender ref={sheet.scrimRef} data-part="scrim" className={sheetScrim} />}
        <Dialog.Popup
          {...native}
          ref={sheet.setSheet}
          // With no id from the app, the sheet keeps the id of Base UI: the trigger names it in aria-controls.
          {...(id === undefined ? null : { id })}
          data-mono="bottom-sheet"
          data-variant="modal"
          data-layout={layout}
          {...sheet.data}
          // bottom-sheet/role: a modal dialog with the title as its name.
          aria-modal={side ? undefined : true}
          // bottom-sheet/focus-open and bottom-sheet/lost-origin: the focus goes to the title, and back at the close.
          initialFocus={() => initialFocus?.current ?? titleRef.current}
          finalFocus={finalFocus}
          className={cx(side ? sheetSide : cx(sheetBottom, sheetLow.modal), className)}
          style={sheet.style}
          onWheel={sheet.onWheel}
          onFocus={sheet.onFocus}
        >
          <SheetSurface
            layout={layout}
            title={
              <Dialog.Title ref={titleRef} tabIndex={-1} data-part="title" className={sheetTitle}>
                {title}
              </Dialog.Title>
            }
            count={count}
            // bottom-sheet/close-ways: the close button at the end side of the header.
            close={<IconButton label={closeLabel} icon={<IconClose />} onClick={() => setOpen(false)} className="shrink-0" />}
            footer={footer}
            resizeLabel={resizeLabel}
            {...sheet.surface}
          >
            {children}
          </SheetSurface>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function PersistentSheet({
  variant: _variant,
  title,
  count,
  children,
  footer,
  snap,
  defaultSnap = 'half',
  onSnapChange,
  layout: ownLayout = 'auto',
  resizeLabel = 'Resize the sheet',
  className,
  ref,
  // The id, aria-describedby, and the data attributes go to the sheet.
  ...native
}: BottomSheetPersistentProps) {
  const titleId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const side = useSide(ownLayout)
  const layout = side ? 'side' : 'bottom'
  useSideSpace(side)
  // bottom-sheet/persistent-snaps: the sheet never closes.
  const sheet = useSheet({
    variant: 'persistent',
    open: true,
    layout,
    snap,
    defaultSnap,
    onSnapChange,
    ref,
    title: titleRef,
    close: () => {},
    dragClose: () => {},
    stay: () => {},
  })
  return (
    // bottom-sheet/role: a region with a name. bottom-sheet/persistent-focus: no scrim, and no focus trap.
    <section
      {...native}
      ref={sheet.setSheet}
      aria-labelledby={titleId}
      data-mono="bottom-sheet"
      data-variant="persistent"
      data-layout={layout}
      {...sheet.data}
      className={cx(side ? sheetSide : cx(sheetBottom, sheetLow.persistent), className)}
      style={sheet.style}
      onWheel={sheet.onWheel}
      onFocus={sheet.onFocus}
    >
      <SheetSurface
        layout={layout}
        title={
          <h2 ref={titleRef} id={titleId} tabIndex={-1} data-part="title" className={sheetTitle}>
            {title}
          </h2>
        }
        count={count}
        footer={footer}
        resizeLabel={resizeLabel}
        {...sheet.surface}
      >
        {children}
      </SheetSurface>
    </section>
  )
}

/**
 * The Bottom sheet: a surface that the user drags between snap points on a phone. From 768 px it is a side sheet with
 * the same content and the same actions (bottom-sheet/surfaces).
 */
export function BottomSheet(props: BottomSheetProps) {
  return props.variant === 'persistent' ? <PersistentSheet {...props} /> : <ModalSheet {...props} />
}
