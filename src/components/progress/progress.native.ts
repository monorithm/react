// The other attributes that the bar, the spinner, and the skeleton pass to an element.
import type { HTMLAttributes } from 'react'

/** No attribute makes a part a target, a stop of the focus, or a disabled control (progress/target, progress/focus, progress/no-disabled). */
export type ProgressNativeProps<Element extends HTMLElement> = Omit<HTMLAttributes<Element>, 'children' | 'onClick' | 'tabIndex' | 'aria-disabled'>

/** progress/no-disabled: a spread of the props of a control can contain a disabled state. It does not go to the element. */
export function withoutDisabled<Native extends object>(native: Native): Native {
  const { disabled: _disabled, 'aria-disabled': _ariaDisabled, ...rest } = native as Native & { disabled?: unknown; 'aria-disabled'?: unknown }
  return rest as Native
}
