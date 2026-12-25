// The Icon button of the language (contract: ir/contracts/icon-button.json). It shares the look of the Button
// (button/button.variants.ts). It is square: the width is the height of its size.
import { Button as Base } from '@base-ui/react/button'
import { type MouseEvent, type ReactNode, type Ref, useId } from 'react'
import type { ButtonNativeProps } from '../button/button'
import { buttonBase, buttonHeights, buttonVariants, type Size } from '../button/button.variants'
import { useIconTip } from '../tooltip/tooltip.tip'
import { iconButtonWidths } from './icon-button.variants'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChange } from '@monorithm/react/lib/icon-change'

export interface IconButtonProps extends ButtonNativeProps {
  /** The accessible name: the action, for example "Search". The icon is not the name (icon-button/name). */
  label: string
  /** The icon. Assistive technology does not read it (icon-button/icon). */
  icon: ReactNode
  /**
   * For an action with two states, for example Save: true when it is on. Assistive technology tells the state, and a press
   * emits the moment toggle in place of press (icon-button/moment). Keep the same label in the two states.
   */
  pressed?: boolean
  /** The icon when pressed is true, for example the filled icon. One icon changes into the other (icon-button/motion). */
  pressedIcon?: ReactNode
  /**
   * ghost for toolbars (the default). round only for search and for the account (icon-button/round). primary for the main
   * action of a row that has no space for a label, for example Send (icon-button/primary). destructive for an action that
   * removes data, for example Delete (icon-button/destructive).
   */
  variant?: 'ghost' | 'outline' | 'secondary' | 'round' | 'primary' | 'destructive'
  size?: Size
  /**
   * A dot badge that shows new items. The text goes into the accessible name, for example "New items" gives the name
   * "Notifications, New items" (icon-button/badge).
   */
  badge?: string
  disabled?: boolean
  /** The cause of the disabled state, for assistive technology and for the tip (icon-button/disabled). */
  disabledReason?: string
  /**
   * The tip with the label, at hover and at keyboard focus (icon-button/tooltip). Put a Tooltip around the icon button for a
   * different text or for a key: it replaces this tip. false: no tip, because the label is on the screen next to the button.
   */
  tooltip?: boolean
  type?: 'button' | 'submit' | 'reset'
  /** Called at the press. The moment press comes first (icon-button/moment). */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  id?: string
  className?: string
  'aria-describedby'?: string
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({
  label,
  icon,
  pressed,
  pressedIcon,
  variant = 'ghost',
  size = 'md',
  badge,
  disabled,
  disabledReason,
  tooltip = true,
  type = 'button',
  onClick,
  id,
  className,
  ref,
  'aria-describedby': describedByProp,
  // The other attributes (for example the attributes of a trigger) go to the element.
  ...native
}: IconButtonProps) {
  const emit = useMoment('icon-button')
  const reasonId = useId()
  const reason = disabled && disabledReason ? reasonId : undefined
  const name = badge ? `${label}, ${badge}` : label
  const { native: attributes, tip } = useIconTip(tooltip ? (disabled && disabledReason) || name : undefined, native)
  return (
    <>
      <Base
        {...attributes}
        ref={ref}
        id={id}
        data-mono="icon-button"
        data-variant={variant}
        data-size={size}
        type={type}
        aria-label={name}
        aria-pressed={pressed ?? native['aria-pressed']}
        disabled={disabled}
        focusableWhenDisabled
        aria-describedby={describedBy(describedByProp, reason)}
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          if (pressed === undefined) emit('press')
          else emit('toggle', pressed ? 'off' : 'on')
          onClick?.(event)
        }}
        className={cx(
          buttonBase,
          'inline-flex p-0',
          buttonVariants[variant],
          buttonHeights[size],
          iconButtonWidths[size],
          variant === 'round' || variant === 'primary' ? 'rounded-mono-full' : 'rounded-mono-md',
          '[--btn-press:var(--mono-scale-press-icon)] [--btn-border-width:var(--mono-icon-button-border)]',
          className,
        )}
      >
        <span aria-hidden="true" data-part="icon" className="inline-flex size-(--mono-size-icon) items-center justify-center [&>svg]:size-full">
          {pressedIcon ? <IconChange icons={{ off: icon, on: pressedIcon }} shown={pressed ? 'on' : 'off'} /> : icon}
        </span>
        {badge ? (
          <span
            aria-hidden="true"
            data-part="badge"
            className={cx(
              'absolute top-(--mono-icon-button-badge-inset) inset-e-(--mono-icon-button-badge-inset) size-(--mono-icon-button-badge-size)',
              'rounded-mono-full bg-mono-accent shadow-[0_0_0_var(--mono-icon-button-badge-ring)_var(--mono-color-role-bg)]',
              // icon-button/forced-colors: the browser removes the fill. The dot then has the color of the system for a link.
              'forced-colors:bg-[LinkText]',
            )}
          />
        ) : null}
        {reason ? (
          <span id={reasonId} hidden>
            {disabledReason}
          </span>
        ) : null}
      </Base>
      {tip}
    </>
  )
}
