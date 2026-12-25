// The Tooltip of the language (contract: tooltip). Base UI gives the behavior: the hover, the focus, Escape, and the
// position. The tokens and the geometry of the contract give the look (tooltip.variants.ts, components.css).
import { Tooltip as Base } from '@base-ui/react/tooltip'
import { cloneElement, type HTMLAttributes, type ReactElement, type ReactNode, type Ref, type RefCallback, useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import { tokens } from '@monorithm/react/tokens/values'
import { axesOf, NO_AXES, offsetOf } from './tooltip.axes'
import { tooltipKeys, tooltipPositioner, tooltipTip } from './tooltip.variants'

/** The hover time before the tip shows, in milliseconds (tooltip/delay). */
const DELAY = tokens['duration.tooltip-delay'].value.value
/** The devices with hover (tooltip/hover-only). */
const HOVER = '(hover: hover)'

export type TooltipSide = 'top' | 'bottom'

/**
 * The other attributes go to the trigger. Thus a tooltip can be the trigger of a menu, a popover, or a dialog: they add
 * their attributes and their ref.
 */
export interface TooltipProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'color'> {
  /** The text: a name or one short fact. It is text only: a tooltip never holds a control (tooltip/no-control). */
  label: string
  /** The key of the control, for example "Ctrl B" (tooltip/keys). */
  keys?: string
  /**
   * The trigger: one element that accepts the attributes and the ref of a control, for example a Button or an
   * IconButton. It has its own name (tooltip/name).
   */
  children: ReactElement<{ 'aria-describedby'?: string; disabled?: boolean; disabledReason?: ReactNode }>
  /** The side of the trigger. If there is no space, the tip goes to the other side (tooltip/position). */
  side?: TooltipSide
  /** The tip shows at the first render. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  ref?: Ref<HTMLElement>
}

export function Tooltip({ label, keys, children, side = 'top', defaultOpen = false, onOpenChange, ref, 'aria-describedby': description, ...rest }: TooltipProps) {
  // A device with no hover shows no tip. An environment with no media queries, and the server, give true.
  const hover = useMediaQuery(HOVER, true)
  const id = useId()
  const trigger = useRef<HTMLElement>(null)
  const [wanted, setWanted] = useState(defaultOpen)
  const [axes, setAxes] = useState(NO_AXES)
  const open = wanted && hover
  // tooltip/role: a disabled button already has its reason as its description. Assistive technology reads it one time.
  const child = children.props
  const told = child.disabled === true && child.disabledReason === label
  const setTrigger = useCallback<RefCallback<HTMLElement>>(
    (element) => {
      if (!element) return
      trigger.current = element
      const takeBack = giveRef(ref, element)
      return () => {
        trigger.current = null
        takeBack()
      }
    },
    [ref],
  )
  // The tip in the portal gets the axes of the trigger before the first frame.
  useLayoutEffect(() => {
    if (open) setAxes(axesOf(trigger.current))
  }, [open])
  return (
    <Base.Root
      open={open}
      disabled={!hover}
      onOpenChange={(next) => {
        setWanted(next)
        onOpenChange?.(next)
      }}
    >
      <Base.Trigger
        {...rest}
        ref={setTrigger}
        delay={DELAY}
        // tooltip/role: the text of the tip is the description of the trigger, together with its own description.
        render={cloneElement(children, { 'aria-describedby': describedBy(description, child['aria-describedby'], open && !told && id) })}
      />
      <Base.Portal>
        <Base.Positioner
          data-mono="tooltip"
          data-theme={axes.theme}
          data-density={axes.density}
          data-motion={axes.motion}
          lang={axes.lang}
          dir={axes.dir}
          side={side}
          align="center"
          sideOffset={() => offsetOf(document.getElementById(id)?.closest('[data-mono="tooltip"]') ?? null)}
          collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
          className={cx(tooltipPositioner, axes.layer)}
        >
          <Base.Popup id={id} role="tooltip" data-part="tip" className={tooltipTip}>
            <span data-part="label">{label}</span>
            {keys ? (
              <>
                {/* The space divides the label and the key for assistive technology. */}{' '}
                <span data-part="keys" className={tooltipKeys}>
                  {keys}
                </span>
              </>
            ) : null}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
