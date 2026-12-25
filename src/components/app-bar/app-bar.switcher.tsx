// The switcher of the account in the phone App bar (contract: ir/contracts/app-bar.json): one button with the avatar and the
// name of the current account. Give it as the trigger of a bottom sheet or of a popover with the accounts.
import type { MouseEvent, Ref } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevron } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'
import { Avatar, type AvatarKind } from '../avatar'
import type { ButtonNativeProps } from '../button/button'
import { switcher, switcherChevron, switcherName } from './app-bar.variants'

/** The other attributes and handlers go to the button. Thus the switcher can be the trigger of an overlay. */
export interface AppBarSwitcherProps extends ButtonNativeProps {
  /** The name of the current account, for example "Sample shop". It also gives the initials of the avatar. */
  name: string
  /** The URL of the photo or of the logo: the thumbnail, 160 px wide. */
  src?: string
  /** organization: a rounded square (the default). person: a round avatar. */
  kind?: AvatarKind
  /** The name of the button, from the name of the account. The default gives "Switch account, current account Sample shop". */
  switchLabel?: (name: string) => string
  /** Called at the press. The moment press comes first (app-bar/moment). */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  className?: string
  ref?: Ref<HTMLButtonElement>
}

const english = (name: string) => `Switch account, current account ${name}`

export function AppBarSwitcher({ name, src, kind = 'organization', switchLabel = english, onClick, className, ref, ...native }: AppBarSwitcherProps) {
  const emit = useMoment('app-bar')
  return (
    <button
      // Safari goes past a native button that has no tabindex.
      tabIndex={0}
      {...native}
      ref={ref}
      type="button"
      data-mono="app-bar"
      data-part="switcher"
      onClick={(event) => {
        emit('press')
        onClick?.(event)
      }}
      className={cx(switcher, FOCUS, className)}
    >
      <Avatar decorative name={name} src={src} kind={kind} size="sm" />
      {/* The name of the button is a hidden text and not an attribute: it contains the text that shows. */}
      <span className="sr-only">{switchLabel(name)}</span>
      {/* app-bar/direction: bdi keeps the direction of the script. Thus the ellipsis is at the end of the name. */}
      <bdi aria-hidden="true" data-part="switcher-name" className={switcherName}>
        {name}
      </bdi>
      <IconChevron data-part="switcher-chevron" className={switcherChevron} />
    </button>
  )
}
