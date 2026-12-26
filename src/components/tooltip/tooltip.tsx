// The Tooltip of the language (contract: tooltip). The tip has its own code (tooltip.tip.tsx), and the tokens and the geometry
// of the contract give its look (tooltip.variants.ts, components.css). A button that has only an icon shows its name with no
// Tooltip around it (icon-button/tooltip).
import { mergeProps } from '@base-ui/react/merge-props'
import { cloneElement, type FocusEvent, type HTMLAttributes, type PointerEvent, type ReactElement, type ReactNode, type Ref, type RefCallback, useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { describedBy } from '@monorithm/react/lib/cx'
import { elementOf } from '@monorithm/react/lib/element-of'
import { giveRef } from '@monorithm/react/lib/give-ref'
import type { TooltipSide } from './tooltip.place'
import { portalOf, TipText, useTip } from './tooltip.tip'
import { afterPress, showFirst, startPress } from './tooltip.trigger'

export type { TooltipSide }

/** The attributes of the trigger that the tooltip reads. */
interface TriggerProps {
  'aria-describedby'?: string
  /** The name of an IconButton, and the text of a Button. */
  label?: ReactNode
  children?: ReactNode
  disabled?: boolean
  disabledReason?: ReactNode
  ref?: Ref<HTMLElement>
}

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
  children: ReactElement
  /** The side of the trigger. If there is no space, the tip goes to the other side (tooltip/position). */
  side?: TooltipSide
  /** The tip shows at the first render. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  ref?: Ref<HTMLElement>
}

export function Tooltip({ label, keys, children: control, side = 'top', defaultOpen = false, onOpenChange, ref, 'aria-describedby': description, ...rest }: TooltipProps) {
  const id = useId()
  const { open, cause, at, send, trigger, node } = useTip({ label, keys, side, id })
  // tooltip/role: a screen reader reads the description when the focus comes. The tip shows later, or it does not show.
  const [focused, setFocused] = useState<HTMLElement | null>(null)
  const stay = useRef<AbortController>(null)
  const focus = {
    // tooltip/press: in Firefox, a press on a list chooses the option before the focus comes.
    onPointerDownCapture: ({ currentTarget }: PointerEvent<HTMLElement>) => startPress(currentTarget),
    onFocus: ({ currentTarget }: FocusEvent<HTMLElement>) => {
      stay.current?.abort()
      stay.current = new AbortController()
      afterPress(currentTarget, () => setFocused(currentTarget), stay.current.signal)
    },
    onBlur: ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
      // The focus can go to a different control of the trigger.
      if (currentTarget.contains(relatedTarget)) return
      stay.current?.abort()
      setFocused(null)
    },
  }
  useEffect(() => () => stay.current?.abort(), [])
  const children = elementOf(control)
  const child = children.props as TriggerProps

  const element = useRef<HTMLElement>(null)
  const childRef = child.ref
  const setElement = useCallback<RefCallback<HTMLElement>>(
    (next) => {
      if (!next) return
      element.current = next
      const takeBack = [ref, childRef].map((each) => giveRef(each, next))
      return () => {
        element.current = null
        for (const take of takeBack) take()
      }
    },
    [ref, childRef],
  )

  const start = useEffectEvent(() => (defaultOpen && element.current ? showFirst(element.current, send) : undefined))
  useLayoutEffect(() => start(), [])

  const tell = useEffectEvent((next: boolean) => {
    // The app knows that the tip shows at the first render.
    if (!next || cause !== 'app') onOpenChange?.(next)
  })
  // tooltip/press: the tip goes away between the two events of one press. If the app renders between the two, a list of the browser
  // loses the option of the press. In this effect, the app renders before the second event.
  const told = useRef(false)
  useLayoutEffect(() => {
    if (told.current === open) return
    told.current = open
    tell(open)
  }, [open])

  // tooltip/role: the tip is the description of the trigger, together with its own description. If the text is already the name
  // of the trigger or the reason of its disabled state, assistive technology reads it one time. The key stays a part of the
  // description (tooltip/keys).
  const on = focused ?? at
  const name = on?.getAttribute('aria-label') ?? on?.textContent?.trim()
  const known = [name, child.label, child.children, child.disabled && child.disabledReason].includes(label)
  const text = known ? keys && `${id}-keys` : id
  const hidden = focused && text && !node
  return (
    <>
      {cloneElement(children as ReactElement<TriggerProps>, {
        ...mergeProps<'button'>(trigger, focus as object, rest as object, child as object),
        ref: setElement,
        'aria-describedby': describedBy(description, child['aria-describedby'], (open || focused) && text),
      })}
      {node}
      {hidden
        ? createPortal(
            <span id={id} hidden>
              <TipText label={label} keys={keys} id={id} />
            </span>,
            portalOf(focused),
          )
        : null}
    </>
  )
}
