// The Popover of the language (contract: popover). Base UI gives the behavior and the accessibility: the dialog role,
// the focus, Escape, and the position. In a small window, the same task opens in the bottom sheet of the language.
// The tokens and the geometry of the contract give the look (popover.variants.ts, components.css).
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Popover as Base } from '@base-ui/react/popover'
import { type ReactElement, type ReactNode, type Ref, type RefObject, useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { useBack } from '@monorithm/react/hooks/use-back'
import { useFocusReturn } from '@monorithm/react/hooks/use-focus-after'
import { useHydrating } from '@monorithm/react/hooks/use-hydrating'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { offsetOf, useOverlayAxes } from '@monorithm/react/hooks/use-overlay-axes'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { elementOf } from '@monorithm/react/lib/element-of'
import { TriggerElement } from '@monorithm/react/lib/trigger-element'
import { BottomSheet } from '../bottom-sheet/bottom-sheet'
import { useAnchor } from './popover.anchor'
import { type PopoverContainer, useContainer } from './popover.container'
import {
  popoverDescription,
  popoverHeader,
  popoverPositioner,
  popoverSheetContent,
  popoverSheetFlush,
  type PopoverSize,
  popoverSurface,
  popoverTitle,
  popoverTrigger,
} from './popover.variants'

/** A phone in landscape: after a turn, its window is narrower than the popover can be. */
const PHONE = `(pointer: coarse) and ${media.belowTablet.replace('width', 'height')}`

export type { PopoverContainer } from './popover.container'
export type { PopoverSize } from './popover.variants'
export type PopoverAlign = 'start' | 'center' | 'end'

export interface PopoverProps {
  /** The button that opens the popover, for example a Button or an IconButton (popover/trigger-state). */
  trigger: ReactElement
  /** The name of the task: "Share the list" (popover/title). */
  title: ReactNode
  /** The content draws its own title. The title of the popover stays its name for assistive technology (popover/title). */
  titleHidden?: boolean
  /** One line of help below the title. */
  description?: ReactNode
  /** The controls of the task. A function gets `close`: call it when the task is complete (popover/close-action). */
  children: ReactNode | ((task: { close: () => void }) => ReactNode)
  /** md is 300 px wide, for a small task. lg is 400 px wide, for a list. A bottom sheet has the full width (popover/width). */
  size?: PopoverSize
  /** No padding at the sides: the content draws its rows to the edges of the popover or of the bottom sheet. */
  flush?: boolean
  /** The edge of the trigger that the popover aligns with (popover/position). */
  align?: PopoverAlign
  /**
   * With no value, the bottom sheet at a width of less than 768 px, and the popover on a larger screen. The container of an
   * open popover does not change (popover/phone).
   */
  container?: PopoverContainer
  open?: boolean
  defaultOpen?: boolean
  /** Called when the popover opens or closes. The moments open and close come first (popover/moment). */
  onOpenChange?: (open: boolean) => void
  /**
   * The control that gets the focus when the popover opens, in the popover and in the bottom sheet. The default in the
   * popover is the first control. The default in the bottom sheet is its title, because a focus in a text field opens the
   * keyboard of the phone (popover/keyboard).
   */
  initialFocus?: RefObject<HTMLElement | null>
  /** The name of the close button of the bottom sheet. The default is "Close". */
  closeLabel?: string
  /** The id of the surface: the popover or the bottom sheet. The data attributes also go to the surface. */
  id?: string
  /** The classes of the surface. */
  className?: string
  /** One more description of the surface. It comes after the line below the title. */
  'aria-describedby'?: string
  /** The surface: the popover or the bottom sheet. */
  ref?: Ref<HTMLElement>
}

export function Popover({
  trigger: control,
  title,
  titleHidden = false,
  description,
  children,
  size = 'md',
  flush = false,
  align = 'start',
  container: ownContainer,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  initialFocus,
  closeLabel,
  id,
  className,
  'aria-describedby': describedByProp,
  ref,
  // The data attributes go to the surface.
  ...native
}: PopoverProps) {
  const trigger = elementOf(control)
  const emit = useMoment('popover')
  const small = useMediaQuery(media.belowTablet)
  const wanted = ownContainer ?? (small ? 'sheet' : 'popover')
  const [state, setState] = useState(defaultOpen)
  const controlled = openProp !== undefined
  // The server does not know the window. Thus an open popover opens in the browser, with the correct container.
  const hydrating = useHydrating()
  const open = !hydrating && (openProp ?? state)
  const sheet = useContainer(wanted, open) === 'sheet'

  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setState(next)
      onOpenChange?.(next)
    },
    [controlled, onOpenChange],
  )

  // popover/moment: open at the first frame of the entrance, close at the first frame of the exit. The bottom sheet
  // emits its own moments.
  const wasOpen = useRef(false)
  useLayoutEffect(() => {
    if (open !== wasOpen.current && !sheet) emit(open ? 'open' : 'close')
    wasOpen.current = open
  }, [open, sheet, emit])

  const triggerRef = useRef<HTMLButtonElement>(null)
  const anchor = useAnchor(triggerRef)
  const positioner = useRef<HTMLDivElement>(null)
  const axes = useOverlayAxes(open, () => triggerRef.current)
  const finalFocus = useFocusReturn(open && !sheet, triggerRef)
  // popover/phone: Back closes the popover. The sheet adds no entry to the history of the page: at the close, it would go back,
  // and a link or a router that closes the popover would lose its new address.
  useBack(open && sheet, () => setOpen(false))
  // popover/position: a popover that is wider than the window after a turn of the phone makes the page wider, and the browser
  // then zooms the page out. A fixed popover does not. A different device keeps the popover that scrolls with the page.
  const phone = useMediaQuery(PHONE)

  const ownTriggerId = useId()
  const triggerId = (trigger.props as { id?: string }).id ?? ownTriggerId
  const ownId = useId()
  const surfaceId = id ?? ownId
  const lineId = useId()
  const line = description ? (
    <p id={lineId} data-part="description" className={popoverDescription}>
      {description}
    </p>
  ) : null
  const content = typeof children === 'function' ? children({ close: () => setOpen(false) }) : children
  // The surface has the same attributes in the two containers. popover/close-action: an action can close the popover and open a
  // dialog. The dialog reads data-trigger, and it gives the focus to the trigger at its close. While the popover stays open, the
  // focus goes back to the control in the popover. The trigger can have its own id in a different element, for example a tooltip.
  const surface = { ...native, id: surfaceId, 'data-trigger': open ? undefined : triggerRef.current?.id || triggerId, 'aria-describedby': describedBy(line && lineId, describedByProp) }

  return (
    <>
      <Base.Root
        open={open && !sheet}
        onOpenChange={(next, details) => {
          // The bottom sheet has its own state, thus the popover of Base UI stays closed.
          if (next && wanted === 'sheet') details.cancel()
          setOpen(next)
        }}
        triggerId={triggerId}
      >
        {/* popover/phone: one trigger for the two containers. Thus it keeps the focus when the window changes. */}
        <Base.Trigger
          ref={triggerRef}
          id={triggerId}
          render={<TriggerElement element={trigger} />}
          className={popoverTrigger}
          {...(open && sheet ? { 'aria-expanded': true, 'aria-controls': surfaceId } : undefined)}
        />
        {/* popover/direction: in right-to-left, the start edge is the right edge of the trigger. */}
        <DirectionProvider direction={axes.dir}>
          <Base.Portal>
            <Base.Positioner
              ref={positioner}
              data-mono="popover"
              data-theme={axes.theme}
              data-density={axes.density}
              data-motion={axes.motion}
              lang={axes.lang}
              dir={axes.dir}
              anchor={anchor}
              side="bottom"
              align={align}
              positionMethod={phone ? 'fixed' : 'absolute'}
              sideOffset={() => offsetOf(positioner.current, '--mono-popover-surface-offset')}
              collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
              className={cx(popoverPositioner, axes.layer)}
            >
              <Base.Popup
                {...surface}
                ref={ref as Ref<HTMLDivElement>}
                data-part="surface"
                data-size={size}
                initialFocus={initialFocus}
                finalFocus={finalFocus}
                className={cx(popoverSurface(size, flush), className)}
              >
                <div className={titleHidden ? 'sr-only' : popoverHeader}>
                  <Base.Title data-part="title" className={popoverTitle}>
                    {title}
                  </Base.Title>
                  {line}
                </div>
                {content}
              </Base.Popup>
            </Base.Positioner>
          </Base.Portal>
        </DirectionProvider>
      </Base.Root>
      <TriggerFocus trigger={triggerRef} opens={open && sheet} />
      {sheet || wanted === 'sheet' ? (
        <BottomSheet
          {...surface}
          ref={ref}
          layout="bottom"
          history={false}
          title={titleHidden ? <span className="sr-only">{title}</span> : title}
          open={open && sheet}
          onOpenChange={setOpen}
          initialFocus={initialFocus}
          closeLabel={closeLabel}
          className={className}
        >
          <div data-mono="popover" data-container="sheet" className={cx(popoverSheetContent, flush && popoverSheetFlush)}>
            {titleHidden && line ? <div className="sr-only">{line}</div> : line}
            {content}
          </div>
        </BottomSheet>
      ) : null}
    </>
  )
}

/**
 * popover/escape: the bottom sheet gives the focus back to the element that has it at the opening. If no element has it,
 * the trigger gets it first: a press does not focus a button in each browser, and the app can open the popover. React
 * runs the effect of this component before the effects of the bottom sheet, because it comes before it in the tree.
 */
function TriggerFocus({ trigger, opens }: { trigger: RefObject<HTMLElement | null>; opens: boolean }) {
  useLayoutEffect(() => {
    const element = trigger.current
    if (opens && element?.ownerDocument.activeElement === element?.ownerDocument.body) element?.focus({ preventScroll: true })
  }, [opens, trigger])
  return null
}
