// The control of the app that opens an overlay, for example a menu or a popover. Base UI always gives `disabled` to the
// element that it renders, also when it is false. A component of the app can set its own disabled state, thus a false value
// must not replace it.
import { useRender } from '@base-ui/react/use-render'
import type { ReactElement } from 'react'

/** Give it to the property `render` of a trigger of Base UI. `element` is the control of the app. */
export function TriggerElement({ element, disabled, ...props }: { element: ReactElement; disabled?: boolean }) {
  return useRender({ render: element, props: disabled ? { ...props, disabled } : props })
}
