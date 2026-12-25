// The Tooltip of the language (contract: tooltip). Base UI gives the behavior: the hover, the focus, Escape, and the
// position. The tokens and the geometry of the contract give the look (tooltip.variants.ts, components.css).
import { Tooltip as Base } from '@base-ui/react/tooltip'
import { cloneElement, type HTMLAttributes, type ReactElement, type Ref, useCallback, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { describedBy } from '@monorithm/react/lib/cx'
import { axesOf, NO_AXES, offsetOf } from './tooltip.axes'
import { tooltipKeys, tooltipPositioner, tooltipTip } from './tooltip.variants'

/** The hover time before the tip shows (tooltip/delay). */
const DELAY = 500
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
  children: ReactElement<{ 'aria-describedby'?: string }>
  /** The side of the trigger. If there is no space, the tip goes to the other side (tooltip/position). */
  side?: TooltipSide
  /** The tip shows at the first render. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  ref?: Ref<HTMLElement>
}

const query = () => (typeof window === 'undefined' || typeof window.matchMedia !== 'function' ? null : window.matchMedia(HOVER))

function subscribe(onChange: () => void) {
  const media = query()
  media?.addEventListener?.('change', onChange)
  return () => media?.removeEventListener?.('change', onChange)
}

/** False on a device with no hover. An environment with no media queries, and the server, give true. */
const useHover = () => useSyncExternalStore(subscribe, () => query()?.matches ?? true, () => true)

export function Tooltip({ label, keys, children, side = 'top', defaultOpen = false, onOpenChange, ref, 'aria-describedby': description, ...rest }: TooltipProps) {
  const hover = useHover()
  const id = useId()
  const trigger = useRef<HTMLElement>(null)
  const [wanted, setWanted] = useState(defaultOpen)
  const [axes, setAxes] = useState(NO_AXES)
  const open = wanted && hover
  const setTrigger = useCallback(
    (el: HTMLElement | null) => {
      trigger.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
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
        render={cloneElement(children, { 'aria-describedby': describedBy(description, children.props['aria-describedby'], open && id) })}
      />
      <Base.Portal>
        <Base.Positioner
          data-mono="tooltip"
          data-theme={axes.theme}
          data-density={axes.density}
          data-motion={axes.motion}
          dir={axes.dir}
          side={side}
          align="center"
          sideOffset={() => offsetOf(document.getElementById(id)?.closest('[data-mono="tooltip"]') ?? null)}
          collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
          className={tooltipPositioner}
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
