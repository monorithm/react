// The trigger of the Menu (contract: ir/contracts/menu.json): a button or an icon button. The menu gives these props to
// the trigger of Base UI Menu, and the action sheet gives them to the trigger of Base UI Dialog. Base UI adds the
// popup attributes: aria-haspopup, aria-expanded, and aria-controls (menu/role).
import { cloneElement, type ReactElement, type ReactNode, type RefCallback } from 'react'
import type { ButtonNativeProps, ButtonProps } from '../button/button'
import type { Size } from '../button/button.variants'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { TriggerElement } from '@monorithm/react/lib/trigger-element'
import { popoverTrigger } from '../popover/popover.variants'
import { menuTrigger, menuTriggerIcon, type MenuTriggerVariant } from './menu.variants'

export interface MenuTriggerOptions {
  /** The control of the app that opens the menu, in place of the button of the menu (menu/trigger-element). */
  element?: ReactElement
  /** The other attributes and the handlers of the app, for example of a tooltip around the menu. */
  native: ButtonNativeProps & Pick<ButtonProps, 'onClick'>
  ref: RefCallback<HTMLButtonElement>
  id: string
  label: string
  icon?: ReactNode
  variant?: MenuTriggerVariant
  size: Size
  disabled?: boolean
  /** The id of the cause of the disabled state, or undefined. */
  reasonId?: string
  describedBy?: string
  className?: string
}

/** The props of the trigger element. */
export function menuTriggerProps({ element, native, ref, id, label, icon, variant, size, disabled, reasonId, className, ...rest }: MenuTriggerOptions) {
  const iconOnly = icon !== undefined && icon !== null
  // menu/trigger: a tooltip of Base UI around the menu sets data-popup-open while its tip shows. On the trigger, this attribute
  // tells that the menu is open, thus only Base UI Menu sets it.
  const { onClick, 'data-popup-open': _tip, ...others } = native as typeof native & { 'data-popup-open'?: string }
  // menu/trigger-element: the element keeps its look and its name. Base UI adds the ref, the handlers, and the popup attributes.
  if (element) {
    // The attributes of the element replace those of the trigger, thus the element gets its own description and the others.
    const description = describedBy((element.props as { 'aria-describedby'?: string })['aria-describedby'], rest.describedBy, reasonId)
    const render = description ? cloneElement(element as ReactElement<{ 'aria-describedby'?: string }>, { 'aria-describedby': description }) : element
    // menu/trigger: while the menu is open, the control keeps its hover look.
    return { ...others, onClick, ref, id, className: cx(popoverTrigger, className), render: <TriggerElement element={render} /> }
  }
  return {
    ...others,
    // menu/disabled-trigger: a press on a disabled trigger does nothing.
    onClick: disabled ? undefined : onClick,
    ref,
    id,
    // The geometry of the look: the trigger has the look of a button or of an icon button (menu/trigger).
    'data-mono': iconOnly ? 'icon-button' : 'button',
    'data-part': 'trigger',
    'data-variant': variant ?? (iconOnly ? 'ghost' : 'secondary'),
    'data-size': size,
    // menu/disabled-trigger: the trigger stays in the focus order. The menu refuses to open (menu.tsx).
    'data-disabled': disabled ? '' : undefined,
    'aria-disabled': disabled || undefined,
    // menu/name: a trigger with only an icon has the label as its text name.
    'aria-label': iconOnly ? label : undefined,
    'aria-describedby': describedBy(rest.describedBy, reasonId),
    className: cx(menuTrigger(iconOnly, variant ?? (iconOnly ? 'ghost' : 'secondary'), size), className),
    children: iconOnly ? (
      <span aria-hidden="true" data-part="icon" className={menuTriggerIcon}>
        {icon}
      </span>
    ) : (
      <span data-part="label">{label}</span>
    ),
  }
}
