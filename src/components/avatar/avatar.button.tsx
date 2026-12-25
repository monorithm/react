// The Avatar button (contract: ir/contracts/avatar.json): the account control in the header. It opens the account menu.
// Base UI gives the behavior and the accessibility of the button. The base of the buttons (../button/button.variants)
// gives the target, the press, the focus ring, and the disabled state.
import { Button as Base } from '@base-ui/react/button'
import { type MouseEvent, type Ref, useId } from 'react'
import type { ButtonNativeProps } from '../button/button'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { AvatarFace } from './avatar'
import { avatarButton, avatarButtonFace, avatarButtonInitials } from './avatar.variants'

/**
 * The other attributes and handlers go to the button. Thus it can be the trigger of a menu, a popover, or a tooltip: they
 * add their attributes, their handlers, and their ref.
 */
export interface AvatarButtonProps extends Omit<ButtonNativeProps, 'name'> {
  /** The name of the person of the account. It gives the initials. It is not the name of the button (avatar/button-role). */
  name: string
  /** The URL of the photo: the thumbnail, 160 px wide (avatar/photo). */
  src?: string
  /** The name of the button for assistive technology. The default is "Account" (avatar/button-role). */
  label?: string
  /** The account menu is open (avatar/keyboard). As the trigger of an overlay, the button gets this state from the overlay. */
  expanded?: boolean
  /** Called at the press. Open the account menu here, 4 px from the button (avatar/menu). The moment press comes first. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  disabled?: boolean
  /** The cause of the disabled state: why the menu does not open, for assistive technology (avatar/disabled). */
  disabledReason?: string
  className?: string
  ref?: Ref<HTMLButtonElement>
}

export function AvatarButton({
  name,
  src,
  label = 'Account',
  expanded = false,
  onClick,
  disabled,
  disabledReason,
  className,
  ref,
  'aria-describedby': describedByProp,
  // avatar/button: a button that opens a menu. The expanded state tells if the menu is open. An overlay that has the
  // button as its trigger gives its own values, for example the popup dialog of a popover.
  'aria-haspopup': popup = 'menu',
  'aria-expanded': open = expanded,
  ...native
}: AvatarButtonProps) {
  const emit = useMoment('avatar')
  const reasonId = useId()
  const reason = disabled && disabledReason ? reasonId : undefined
  return (
    <Base
      {...native}
      ref={ref}
      type="button"
      data-mono="avatar"
      data-variant="button"
      // avatar/button-role: a button with the name Account. The initials are not the name.
      aria-label={label}
      aria-haspopup={popup}
      aria-expanded={open}
      // avatar/disabled: the button stays in the focus order. Base UI stops the press.
      disabled={disabled}
      focusableWhenDisabled
      aria-describedby={describedBy(describedByProp, reason)}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        // avatar/moment: the click comes at the release on the button, or at Enter or Space. Not at pointer down.
        emit('press')
        onClick?.(event)
      }}
      className={cx(avatarButton, className)}
    >
      <AvatarFace aria-hidden name={name} src={src} className={avatarButtonFace} initialsClassName={avatarButtonInitials} />
      {reason ? (
        <span id={reasonId} hidden>
          {disabledReason}
        </span>
      ) : null}
    </Base>
  )
}
