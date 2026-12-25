// The Tooltip of the language (contract: tooltip). Base UI gives the behavior: the hover, the focus, Escape, and the
// position. The tokens and the geometry of the contract give the look (tooltip.variants.ts, components.css).
import { Tooltip as Base } from '@base-ui/react/tooltip'
import { cloneElement, type HTMLAttributes, type ReactElement, type ReactNode, type Ref, type RefCallback, useCallback, useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { offsetOf, useOverlayAxes } from '@monorithm/react/hooks/use-overlay-axes'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { giveRef } from '@monorithm/react/lib/give-ref'
import { tokens } from '@monorithm/react/tokens/values'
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
  const open = wanted && hover
  const axes = useOverlayAxes(open, () => trigger.current)
  // tooltip/role: a disabled button already has its reason as its description. Assistive technology reads it one time, and the
  // key of the tip stays a part of the description (tooltip/keys).
  const child = children.props
  const told = child.disabled === true && child.disabledReason === label
  const keysId = `${id}-keys`
  const text = told ? keys && keysId : id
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
  // tooltip/escape: Escape hides only the tip. The focus can be in a field of a dialog while the pointer is on the trigger: the
  // tip takes the key before the dialog gets it. With an input method, Escape stops the composition of the text. Base UI closes
  // the tip, thus the tip does not come again while the pointer stays on the trigger.
  const actions = useRef<Base.Root.Actions>(null)
  const hide = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    actions.current?.close()
  })
  useEffect(() => {
    if (!open) return
    const page = trigger.current?.ownerDocument ?? document
    const end = new AbortController()
    page.addEventListener('keydown', (event) => hide(event), { capture: true, signal: end.signal })
    return () => end.abort()
  }, [open])
  return (
    <Base.Root
      open={open}
      disabled={!hover}
      actionsRef={actions}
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
        render={cloneElement(children, { 'aria-describedby': describedBy(description, child['aria-describedby'], open && text) })}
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
          sideOffset={() => offsetOf(document.getElementById(id)?.closest('[data-mono="tooltip"]') ?? null, '--mono-tooltip-tip-offset')}
          collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
          className={cx(tooltipPositioner, axes.layer)}
        >
          <Base.Popup id={id} role="tooltip" data-part="tip" className={tooltipTip}>
            <span data-part="label">{label}</span>
            {keys ? (
              <>
                {/* The space divides the label and the key for assistive technology. */}{' '}
                <span id={keysId} data-part="keys" className={tooltipKeys}>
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
