// The input chip (contract: chip, the variant input): one value of a field, with a button that removes it.
import { Button as BaseButton } from '@base-ui/react/button'
import { type HTMLAttributes, type KeyboardEvent, type Ref, useId, useRef } from 'react'
import { useFocusAfter } from '@monorithm/react/hooks/use-focus-after'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconClose } from '@monorithm/react/icons'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { chipInput, chipInputLabel, chipRemove } from './chip.variants'

/**
 * input: a value that the user added to a field, for example a tag. The ref and aria-describedby go to the remove button,
 * the only control of the chip. The other attributes go to the root.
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
  ref?: Ref<HTMLButtonElement>
  value?: never
  separator?: never
  expanded?: never
  onClick?: never
  pressed?: never
  defaultPressed?: never
  onPressedChange?: never
}

const REMOVE = '[data-mono="chip"][data-variant="input"] [data-part="remove"]'

/** chip/input-focus: the button of the next chip, or of the previous chip. With no chip: the set. */
function nearChip(chip: HTMLElement): HTMLElement | null {
  const set = chip.closest<HTMLElement>('[data-mono="chip"][data-part="set"]')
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
  const reasonId = useId()
  const reason = disabled && disabledReason ? reasonId : undefined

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
        ref={ref}
        data-part="remove"
        // chip/input-disabled: the button stays in the focus order. Base UI stops the press.
        disabled={disabled}
        focusableWhenDisabled
        aria-label={removeLabel(children)}
        aria-describedby={describedBy(describedByProp, reason)}
        onClick={remove}
        onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
          // chip/input-keyboard: a key that the user holds down removes one chip only.
          if ((event.key !== 'Delete' && event.key !== 'Backspace') || event.repeat) return
          event.preventDefault()
          remove()
        }}
        className={chipRemove}
      >
        <IconClose />
      </BaseButton>
      {reason ? (
        <span id={reasonId} hidden>
          {disabledReason}
        </span>
      ) : null}
    </span>
  )
}
