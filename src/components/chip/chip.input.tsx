// The input chip (contract: chip, the variant input): one value of a field, with a button that removes it.
import { Button as BaseButton } from '@base-ui/react/button'
import { type KeyboardEvent, type ReactNode, type Ref, useId, useLayoutEffect, useRef } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconClose } from '@monorithm/react/icons'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { chipInput, chipInputLabel, chipRemove } from './chip.variants'

/** input: a value that the user added to a field, for example a tag. */
export interface ChipInputProps {
  variant: 'input'
  /** The value, for example "Blue". */
  children: ReactNode
  /** Called when the user removes the value. Remove the chip here (chip/input-remove). */
  onRemove: () => void
  /**
   * The full name of the remove button, for a language with a different order of the words. With no value, the name is
   * the remove word and the label: "Remove Blue" (chip/input-role).
   */
  removeLabel?: string
  /** The word before the label in the name of the remove button. The default is "Remove". */
  removeWord?: string
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology (chip/input-disabled). */
  disabledReason?: string
  id?: string
  className?: string
  'aria-describedby'?: string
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

/** The control that gets the focus when this chip goes away (chip/input-focus). */
function nextFocus(chip: HTMLElement): HTMLElement | null {
  const set = chip.closest<HTMLElement>('[data-mono="chip"][data-part="set"]')
  const buttons = [...((set ?? chip.parentElement)?.querySelectorAll<HTMLElement>(REMOVE) ?? [])]
  const index = buttons.findIndex((button) => chip.contains(button))
  return buttons[index + 1] ?? buttons[index - 1] ?? set
}

export function InputChip(props: ChipInputProps) {
  const { children, onRemove, removeLabel, removeWord = 'Remove', disabled, disabledReason, id, className, ref } = props
  const emit = useMoment('chip')
  const chip = useRef<HTMLSpanElement>(null)
  const labelId = useId()
  const buttonId = useId()
  const reasonId = useId()
  const reason = disabled && disabledReason ? reasonId : undefined

  // chip/input-focus: at the removal of the chip, its button is in the document until the end of this function.
  useLayoutEffect(() => {
    const el = chip.current
    return () => {
      if (el?.contains(document.activeElement)) nextFocus(el)?.focus()
    }
  }, [])

  const remove = () => {
    if (disabled) return
    // chip/input-moment: the value goes off.
    emit('select', 'off')
    onRemove()
  }
  return (
    <span ref={chip} id={id} data-mono="chip" data-variant="input" data-disabled={disabled ? '' : undefined} className={cx(chipInput, className)}>
      <span id={labelId} data-part="label" className={chipInputLabel}>
        {children}
      </span>
      <BaseButton
        ref={ref}
        id={buttonId}
        data-part="remove"
        // chip/input-disabled: the button stays in the focus order. Base UI stops the press.
        disabled={disabled}
        focusableWhenDisabled
        aria-label={removeLabel ?? removeWord}
        aria-labelledby={removeLabel ? undefined : `${buttonId} ${labelId}`}
        aria-describedby={describedBy(props['aria-describedby'], reason)}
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
