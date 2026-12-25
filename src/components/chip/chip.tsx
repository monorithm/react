// The Chip of the language (contract: ir/contracts/chip.json). Base UI gives the behavior and the accessibility of the
// button. The tokens and the geometry of the contract give the look (chip.variants.ts, components.css). The input chip is
// in chip.input.tsx.
import { Button as BaseButton } from '@base-ui/react/button'
import { type MouseEvent, type ReactNode, type Ref, useContext, useId, useImperativeHandle, useRef, useState } from 'react'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconCheck, IconChevron } from '@monorithm/react/icons'
import type { ButtonNativeProps } from '../button/button'
import { ChipGroupContext, setOf } from './chip.context'
import { type ChipInputProps, InputChip } from './chip.input'
import { chipBase, chipIcon, chipLabel, chipStates } from './chip.variants'

export type ChipVariant = 'filter' | 'menu' | 'input'

/**
 * The other attributes and handlers go to the button. Thus a chip can be the trigger of a tooltip, a popover, or a menu:
 * they add their attributes, their handlers, and their ref (chip/trigger).
 */
interface CommonProps extends ButtonNativeProps {
  /** The label: the name of the filter, for example "On sale" or "Size" (chip/name). */
  children: ReactNode
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology (chip/disabled). */
  disabledReason?: string
  /** Called at the press. For a menu chip: open the menu here, 4 px from the chip (chip/menu). */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  className?: string
  ref?: Ref<HTMLButtonElement>
}

/** filter: a toggle button that turns one filter on or off. The default. */
export interface ChipFilterProps extends CommonProps {
  variant?: 'filter'
  /** The chip is on. With this prop, the app keeps the state. */
  pressed?: boolean
  /** The state at the start, when the app does not keep the state. */
  defaultPressed?: boolean
  /** Called at the change of the state, with the new state. The moment select comes first (chip/moment). */
  onPressedChange?: (pressed: boolean) => void
  value?: never
  separator?: never
  expanded?: never
}

/** menu: a button that opens a menu of values for one filter. */
export interface ChipMenuProps extends CommonProps {
  variant: 'menu'
  /** The value that applies, for example "Medium". The label shows "Size: Medium", and the chip is on (chip/menu-value). */
  value?: ReactNode
  /** The text between the label and the value. The default is ": ". Give the separator of the language of the app. */
  separator?: string
  /** The menu is open (chip/menu-role). As the trigger of an overlay, the chip gets this state from the overlay. */
  expanded?: boolean
  pressed?: never
  defaultPressed?: never
  onPressedChange?: never
}

export type ChipProps = ChipFilterProps | ChipMenuProps | ChipInputProps

export function Chip(props: ChipProps) {
  if (props.variant === 'input') return <InputChip {...props} />
  return props.variant === 'menu' ? <MenuChip {...props} /> : <FilterChip {...props} />
}

interface ChipButtonProps extends CommonProps {
  variant: 'filter' | 'menu'
  /** The chip is on: its look, and its pressed state. */
  on: boolean
}

/** The button that the filter chip and the menu chip share. */
function ChipButton({ variant, on, children, disabled, disabledReason, className, ref, 'aria-describedby': describedByProp, ...native }: ChipButtonProps) {
  const button = useRef<HTMLButtonElement>(null)
  useImperativeHandle(ref, () => button.current as HTMLButtonElement, [])
  const reasonId = useId()
  const reason = disabled && disabledReason ? reasonId : undefined
  // chip/set-focus: the app can remove the chip at its press, also in a component that does not render the set again.
  useFocusAfter(button, setOf)
  return (
    <BaseButton
      {...native}
      ref={button}
      data-mono="chip"
      data-variant={variant}
      // chip/role and chip/menu-role: the pressed state tells if the chip is on.
      aria-pressed={on}
      // chip/disabled: the chip stays in the focus order. Base UI stops the press.
      disabled={disabled}
      focusableWhenDisabled
      aria-describedby={describedBy(describedByProp, reason)}
      className={cx(chipBase, on ? chipStates.on : chipStates.off, className)}
    >
      {children}
      {/* The cause of the disabled state: hidden text that aria-describedby gives to assistive technology. */}
      {reason ? (
        <span id={reasonId} hidden>
          {disabledReason}
        </span>
      ) : null}
    </BaseButton>
  )
}

function FilterChip({ children, pressed, defaultPressed = false, onPressedChange, onClick, ...button }: ChipFilterProps) {
  const emit = useMoment('chip')
  const [inner, setInner] = useState(defaultPressed)
  // chip/clear: a press on Clear filters sets the chip off. The change emits no moment (chip/menu-moment).
  const clears = useContext(ChipGroupContext)
  const [seen, setSeen] = useState(clears)
  if (seen !== clears) {
    setSeen(clears)
    setInner(false)
  }
  const on = pressed ?? inner
  return (
    <ChipButton
      {...button}
      variant="filter"
      on={on}
      onClick={(event) => {
        // chip/moment: the click comes at the release on the chip, or at Enter or Space. Not at pointer down.
        emit('select', on ? 'off' : 'on')
        if (pressed === undefined) setInner(!on)
        onPressedChange?.(!on)
        onClick?.(event)
      }}
    >
      {/* chip/on-sign: a filter chip that is on shows a check at the start side of the label. */}
      {on ? <IconCheck data-part="check" className={chipIcon} /> : null}
      {/* chip/direction: a label that starts with a number keeps its order, for example "30 cm". */}
      <span data-part="label" className={chipLabel}>
        <bdi>{children}</bdi>
      </span>
    </ChipButton>
  )
}

// chip/menu-moment: a menu chip emits no moment. The menu emits open, select, and close.
function MenuChip({
  children,
  value,
  separator = ': ',
  expanded = false,
  // chip/menu-role: a button that opens a menu. The expanded state tells if the menu is open. An overlay that has the chip
  // as its trigger gives its own values, for example the popup dialog of a popover.
  'aria-haspopup': popup = 'menu',
  'aria-expanded': open = expanded,
  ...button
}: ChipMenuProps) {
  // chip/menu-value: a menu chip with a value is on. When no value applies, the chip is off.
  const on = value !== undefined && value !== null && value !== false && value !== ''
  return (
    <ChipButton {...button} on={on} aria-haspopup={popup} aria-expanded={open}>
      {/* chip/name: the label names the filter and the value that applies, for example "Size: Medium". */}
      <span data-part="label" className={chipLabel}>
        <bdi>{children}</bdi>
        {on ? (
          <>
            {separator}
            <bdi>{value}</bdi>
          </>
        ) : null}
      </span>
      {/* chip/menu-value: the chevron at the end side of the label, not a check. */}
      <IconChevron data-part="chevron" className={chipIcon} />
    </ChipButton>
  )
}
