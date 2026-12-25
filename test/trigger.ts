// The check of a component that can be the trigger of an overlay. Tooltip, Popover, and Menu add their attributes, their
// handlers, and their ref to the trigger. Each of them must arrive at the control.
import { fireEvent } from '@testing-library/react'
import { createRef } from 'react'
import { expect, vi } from 'vitest'

const ATTRIBUTES = {
  id: 'trigger',
  title: 'A title',
  'data-testid': 'trigger',
  'data-popup-open': '',
  'aria-haspopup': 'dialog',
  'aria-expanded': true,
  'aria-controls': 'surface',
  'aria-pressed': true,
} as const

/** The handlers that arrive in each state. */
const ALWAYS = {
  onFocus: 'focus',
  onBlur: 'blur',
  onPointerEnter: 'pointerEnter',
  onPointerLeave: 'pointerLeave',
  onMouseEnter: 'mouseEnter',
  onMouseMove: 'mouseMove',
  onMouseLeave: 'mouseLeave',
  onTouchStart: 'touchStart',
} as const

/** The handlers of a press. A disabled control does not call them, thus it does not open the overlay. */
const PRESS = { onPointerDown: 'pointerDown', onMouseDown: 'mouseDown', onKeyDown: 'keyDown', onKeyUp: 'keyUp', onClick: 'click' } as const

type Handler = keyof typeof ALWAYS | keyof typeof PRESS

/** The props that an overlay adds to its trigger. Spread them on the component. */
export function triggerProps() {
  const handlers = Object.fromEntries([...Object.keys(ALWAYS), ...Object.keys(PRESS)].map((name) => [name, vi.fn()])) as Record<Handler, ReturnType<typeof vi.fn<() => void>>>
  return { ...ATTRIBUTES, ...handlers, ref: createRef<HTMLButtonElement>() }
}

/** Examines that each attribute, each handler, and the ref of triggerProps arrive at the control. */
export function expectTrigger(control: HTMLElement, props: ReturnType<typeof triggerProps>, { disabled = false } = {}) {
  expect(props.ref.current).toBe(control)
  for (const [name, value] of Object.entries(ATTRIBUTES)) expect([name, control.getAttribute(name)]).toEqual([name, String(value)])
  for (const [name, event] of Object.entries({ ...ALWAYS, ...PRESS })) {
    fireEvent[event](control)
    expect([name, props[name as Handler].mock.calls.length]).toEqual([name, disabled && name in PRESS ? 0 : 1])
  }
}
