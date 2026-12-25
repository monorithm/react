// The Popover of the language (contract: popover). Base UI gives the behavior and the accessibility: the dialog role,
// the focus, Escape, and the position. In a small window, the same task opens in the bottom sheet of the language.
// The tokens and the geometry of the contract give the look (popover.variants.ts, components.css).
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Popover as Base } from '@base-ui/react/popover'
import { type ReactElement, type ReactNode, type Ref, type RefObject, useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { media, useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { BottomSheet } from '../bottom-sheet/bottom-sheet'
import { axesOf, NO_AXES, offsetOf } from './popover.axes'
import { type PopoverContainer, useClient, useContainer } from './popover.container'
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
   * The control that gets the focus when the popover opens. The default is the first control. The default in the bottom
   * sheet is its title, because a focus in a text field opens the keyboard of the phone (popover/keyboard).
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
  trigger,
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
  const emit = useMoment('popover')
  const small = useMediaQuery(media.belowTablet)
  const wanted = ownContainer ?? (small ? 'sheet' : 'popover')
  const [state, setState] = useState(defaultOpen)
  const controlled = openProp !== undefined
  const client = useClient()
  const open = client && (openProp ?? state)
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
  const positioner = useRef<HTMLDivElement>(null)
  const [axes, setAxes] = useState(NO_AXES)
  // The surface in the portal gets the axes of the trigger before the first frame.
  useLayoutEffect(() => {
    if (open) setAxes(axesOf(triggerRef.current))
  }, [open])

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
  // The surface has the same attributes in the two containers.
  const surface = { ...native, id: surfaceId, 'aria-describedby': describedBy(line && lineId, describedByProp) }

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
          render={trigger}
          className={popoverTrigger}
          {...(open && sheet ? { 'aria-expanded': true, 'aria-controls': surfaceId, 'data-popup-open': '' } : undefined)}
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
              side="bottom"
              align={align}
              sideOffset={() => offsetOf(positioner.current)}
              collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
              className={cx(popoverPositioner, axes.layer)}
            >
              <Base.Popup
                {...surface}
                ref={ref as Ref<HTMLDivElement>}
                data-part="surface"
                data-size={size}
                initialFocus={initialFocus}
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
          title={titleHidden ? <span className="sr-only">{title}</span> : title}
          open={open && sheet}
          onOpenChange={setOpen}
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
