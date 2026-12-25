// An option of the Radio group (contract: ir/contracts/radio-group.json): a row, or an option card in the cards variant.
import { Radio as BaseRadio } from '@base-ui/react/radio'
import { type ReactNode, type Ref, useContext, useId, useRef } from 'react'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { DESCRIPTION, FOCUS, LABEL, LINE, ROW, ROW_INNER, TEXT } from '@monorithm/react/lib/row'
import { useFocusExit } from '@monorithm/react/hooks/use-focus-exit'
import { RadioGroupContext } from './radio-group.context'
import { radioCard, radioDot, radioRing } from './radio-group.variants'

export interface RadioProps {
  value: string
  /** The name of the option. */
  label: ReactNode
  /** Help text under the label. */
  description?: ReactNode
  /** The cause of the disabled state. It replaces the description when the option is disabled (radio-group/disabled). */
  disabledReason?: ReactNode
  /** A value at the end side of an option card, for example a price. */
  detail?: ReactNode
  disabled?: boolean
  /** The id of the control. The control also gets aria-describedby and each data attribute. */
  id?: string
  /** The class of the row or the card: the root. */
  className?: string
  'aria-describedby'?: string
  /** The control: the element that takes the focus. */
  ref?: Ref<HTMLElement>
}

export function Radio({
  value,
  label,
  description,
  disabledReason,
  detail,
  disabled,
  id,
  className,
  ref,
  'aria-describedby': describedByApp,
  ...rest
}: RadioProps) {
  const { variant, invalid, tabStop } = useContext(RadioGroupContext)
  const line = useRef<HTMLSpanElement>(null)
  // radio-group/focus-stays
  useFocusExit(line, '[role="radiogroup"]', '[role="radio"]')
  const labelId = useId()
  const descriptionId = useId()
  const help = disabled && disabledReason ? disabledReason : description
  // radio-group/error: each available option shows the error of the group.
  const wrong = (invalid && !disabled) || undefined
  const control = (
    <span ref={line} className={LINE}>
      <BaseRadio.Root
        {...rest}
        ref={ref}
        // Base UI puts its property id on the hidden input. The id of the app is on the control.
        render={id ? <span id={id} /> : undefined}
        value={value}
        disabled={disabled}
        {...(tabStop === undefined ? null : { tabIndex: value === tabStop ? 0 : -1 })}
        data-invalid={variant === 'list' ? wrong : undefined}
        aria-labelledby={labelId}
        aria-describedby={describedBy(describedByApp, Boolean(help) && descriptionId)}
        // radio-group/focus: a row shows the ring on the ring of the option. A card shows it on the full card.
        className={cx(radioRing, variant === 'list' ? FOCUS : 'outline-none')}
      >
        <BaseRadio.Indicator keepMounted data-part="dot" className={radioDot} />
      </BaseRadio.Root>
    </span>
  )
  const text = (
    <span className={cx(TEXT, 'flex-1')}>
      <span id={labelId} className={cx(LABEL, variant === 'cards' && 'font-mono-strong')}>
        {label}
      </span>
      {help ? (
        <span id={descriptionId} className={DESCRIPTION}>
          {help}
        </span>
      ) : null}
    </span>
  )
  if (variant === 'cards') {
    return (
      <label data-part="option" data-invalid={wrong} className={cx(radioCard, className)}>
        {control}
        {text}
        {detail ? (
          <span data-part="detail" className="shrink-0 whitespace-nowrap text-mono-small text-mono-fg-strong tabular-nums [label:has([data-disabled])_&]:opacity-(--mono-opacity-disabled)">
            {detail}
          </span>
        ) : null}
      </label>
    )
  }
  return (
    <label data-part="option" className={cx(ROW, className)}>
      <span className={cx(ROW_INNER, 'gap-(--mono-radio-group-option-gap)')}>
        {control}
        {text}
      </span>
    </label>
  )
}
