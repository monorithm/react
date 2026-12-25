// The input chip (contract: chip, the variant input): one value of a field, with a button that removes it.
import { Button as BaseButton } from '@base-ui/react/button'
import { type HTMLAttributes, type KeyboardEvent, type Ref, useId, useImperativeHandle, useRef } from 'react'
import { useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconClose } from '@monorithm/react/icons'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { useTip } from '../tooltip/tooltip.tip'
import { TIP } from '../tooltip/tooltip.trigger'
import { setOf } from './chip.context'
import { chipInput, chipInputLabel, chipRemove } from './chip.variants'

/**
 * input: a value that the user added to a field, for example a tag. The ref, the handlers, and the other attributes go to the
 * chip, thus a tooltip shows also at a hover on the label. aria-describedby goes to the remove button, the only control.
 */
export interface ChipInputProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'onClick'> {
  variant: 'input'
  /** The value, for example "Blue". */
  children: string
  /** Called when the user removes the value. Remove the chip here (chip/input-remove). */
  onRemove: () => void
  /** The name of the remove button, with the value in it. The default is "Remove Blue" (chip/input-role). */
  removeLabel?: (name: string) => string
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology (chip/input-disabled). */
  disabledReason?: string
  ref?: Ref<HTMLSpanElement>
  value?: never
  separator?: never
  expanded?: never
  onClick?: never
  pressed?: never
  defaultPressed?: never
  onPressedChange?: never
}

const REMOVE = '[data-mono="chip"][data-variant="input"] [data-part="remove"]'

/**
 * chip/input-focus: after a key, the button of the next chip, or of the previous chip. After a press with a pointer, and with no
 * chip: the set. Else the next Space, which scrolls the page, would remove one more chip.
 */
function nearChip(chip: HTMLElement, byKey: boolean): HTMLElement | null {
  const set = setOf(chip)
  if (!byKey) return set
  const buttons = [...((set ?? chip.parentElement)?.querySelectorAll<HTMLElement>(REMOVE) ?? [])]
  const index = buttons.findIndex((button) => chip.contains(button))
  return buttons[index + 1] ?? buttons[index - 1] ?? set
}

export function InputChip({
  variant,
  children,
  onRemove,
  removeLabel = (name) => `Remove ${name}`,
  disabled,
  disabledReason,
  className,
  ref,
  'aria-describedby': describedByProp,
  ...native
}: ChipInputProps) {
  const emit = useMoment('chip')
  const chip = useRef<HTMLSpanElement>(null)
  useImperativeHandle(ref, () => chip.current as HTMLSpanElement, [])
  const reasonId = useId()
  const reason = disabled && disabledReason ? reasonId : undefined

  // chip/trigger: a tooltip of the app around the chip is for the full chip. Then the button has no tip of its own.
  const { trigger, node: tip } = useTip({ label: TIP in native ? undefined : (disabled && disabledReason) || removeLabel(children) })

  useFocusAfter(chip, nearChip)

  const remove = () => {
    if (disabled) return
    // chip/input-moment: the value goes off.
    emit('select', 'off')
    onRemove()
  }
  return (
    <span {...native} ref={chip} data-mono="chip" data-variant={variant} data-disabled={disabled ? '' : undefined} className={cx(chipInput, className)}>
      {/* chip/input-look: a value that starts with a number keeps its order, also in a different direction. */}
      <span data-part="label" className={chipInputLabel}>
        <bdi>{children}</bdi>
      </span>
      <BaseButton
        {...trigger}
        data-part="remove"
        // chip/input-disabled: the button stays in the focus order. Base UI stops the press.
        disabled={disabled}
        focusableWhenDisabled
        aria-label={removeLabel(children)}
        aria-describedby={describedBy(describedByProp, reason)}
        onClick={remove}
        onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
          const removes = event.key === 'Delete' || event.key === 'Backspace'
          // chip/input-keyboard: a key that the user holds down removes one chip only. The browser presses the button at each
          // repeat of Enter.
          if (removes || event.repeat) event.preventDefault()
          if (removes && !event.repeat) remove()
        }}
        className={chipRemove}
      >
        <IconClose />
      </BaseButton>
      {tip}
      {reason ? (
        <span id={reasonId} hidden>
          {disabledReason}
        </span>
      ) : null}
    </span>
  )
}
