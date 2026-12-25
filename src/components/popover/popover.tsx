// The Popover of the language (contract: popover). Base UI gives the behavior and the accessibility: the dialog role,
// the focus, Escape, and the position. In a small window, the same task opens in the bottom sheet of the language.
// The tokens and the geometry of the contract give the look (popover.variants.ts, components.css).
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Popover as Base } from '@base-ui/react/popover'
import { type ReactElement, type ReactNode, type RefObject, useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import { BottomSheet } from '../bottom-sheet/bottom-sheet'
import { axesOf, NO_AXES, offsetOf, useSmallWindow } from './popover.axes'
import {
  popoverDescription,
  popoverHeader,
  popoverPositioner,
  popoverSheetContent,
  type PopoverSize,
  popoverSurface,
  popoverTitle,
  popoverTrigger,
} from './popover.variants'

export type { PopoverSize } from './popover.variants'
export type PopoverAlign = 'start' | 'center' | 'end'
/** The container of the task: the popover at the trigger, or the bottom sheet (popover/phone). */
export type PopoverContainer = 'popover' | 'sheet'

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
  /** md is 300 px wide, for a small task. lg is 400 px wide, for a list (popover/width). */
  size?: PopoverSize
  /** No padding: the content draws its rows to the edges of the popover. */
  flush?: boolean
  /** The edge of the trigger that the popover aligns with (popover/position). */
  align?: PopoverAlign
  /** With no value, the bottom sheet at a width of less than 768 px, and the popover on a larger screen. */
  container?: PopoverContainer
  open?: boolean
  defaultOpen?: boolean
  /** Called when the popover opens or closes. The moments open and close come first (popover/moment). */
  onOpenChange?: (open: boolean) => void
  /** The control that gets the focus when the popover opens. The default is the first control. */
  initialFocus?: RefObject<HTMLElement | null>
  /** The name of the close button of the bottom sheet. The default is "Close". */
  closeLabel?: string
  className?: string
}

export function Popover(props: PopoverProps) {
  const { trigger, title, titleHidden = false, description, children, container, onOpenChange } = props
  const emit = useMoment('popover')
  const small = useSmallWindow()
  const sheet = (container ?? (small ? 'sheet' : 'popover')) === 'sheet'
  const [state, setState] = useState(props.defaultOpen ?? false)
  const controlled = props.open !== undefined
  const open = props.open ?? state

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

  const content = typeof children === 'function' ? children({ close: () => setOpen(false) }) : children

  if (sheet) {
    return (
      <BottomSheet layout="bottom" trigger={trigger} title={title} open={open} onOpenChange={setOpen} closeLabel={props.closeLabel}>
        <div data-mono="popover" data-container="sheet" className={popoverSheetContent}>
          {description ? <p className={popoverDescription}>{description}</p> : null}
          {content}
        </div>
      </BottomSheet>
    )
  }
  return (
    <PopoverSurface {...props} open={open} setOpen={setOpen} titleHidden={titleHidden}>
      {content}
    </PopoverSurface>
  )
}

interface SurfaceProps extends Omit<PopoverProps, 'children'> {
  children: ReactNode
  open: boolean
  setOpen: (open: boolean) => void
}

function PopoverSurface({ trigger, title, titleHidden, description, children, size = 'md', flush = false, align = 'start', open, setOpen, initialFocus, className }: SurfaceProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const positioner = useRef<HTMLDivElement>(null)
  const triggerId = useId()
  const [axes, setAxes] = useState(NO_AXES)
  // The surface in the portal gets the axes of the trigger before the first frame.
  useLayoutEffect(() => {
    if (open) setAxes(axesOf(triggerRef.current))
  }, [open])
  const id = (trigger.props as { id?: string }).id ?? triggerId
  return (
    <Base.Root open={open} onOpenChange={(next) => setOpen(next)} triggerId={id}>
      <Base.Trigger ref={triggerRef} id={id} render={trigger} className={popoverTrigger} />
      {/* popover/direction: in right-to-left, the start edge is the right edge of the trigger. */}
      <DirectionProvider direction={axes.dir}>
        <Base.Portal>
          <Base.Positioner
            ref={positioner}
            data-mono="popover"
            data-theme={axes.theme}
            data-density={axes.density}
            data-motion={axes.motion}
            dir={axes.dir}
            side="bottom"
            align={align}
            sideOffset={() => offsetOf(positioner.current)}
            collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
            className={popoverPositioner}
          >
            <Base.Popup data-part="surface" data-size={size} initialFocus={initialFocus} className={cx(popoverSurface(size, flush), className)}>
              <div className={titleHidden ? 'sr-only' : popoverHeader}>
                <Base.Title data-part="title" className={popoverTitle}>
                  {title}
                </Base.Title>
                {description ? (
                  <Base.Description data-part="description" className={popoverDescription}>
                    {description}
                  </Base.Description>
                ) : null}
              </div>
              {children}
            </Base.Popup>
          </Base.Positioner>
        </Base.Portal>
      </DirectionProvider>
    </Base.Root>
  )
}
