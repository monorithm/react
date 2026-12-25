// An action of a post, for example Save or Comments, with its number (feed-video/role). It is on the picture in a narrow
// window, and next to the picture in a wide window. The button is also behind the number: a press on the number is a press
// on the action, and the focus ring goes around the two (feed-video/target). The number is not in the button, because the
// name of the button has the complete number and not the short one.
import type { ReactNode } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChange } from '@monorithm/react/lib/icon-change'
import { MediaButton, type MediaButtonProps } from '../image-frame/image-frame.on-media'
import { action, actionCount, actionWithCount } from './feed-video.variants'

export interface FeedActionProps extends Omit<MediaButtonProps, 'look' | 'quiet' | 'className'> {
  /** The name for assistive technology, with the complete number, for example "Save, 1,204 saves". */
  label: string
  /** The icon. */
  icon: ReactNode
  /** The short number below the icon, for example "1.2K". */
  count?: ReactNode
  /** For an action with two states: true when it is on. A press then emits the moment toggle in place of press (feed-video/moment). */
  pressed?: boolean
  /** The icon when pressed is true, for example the filled icon. One icon changes into the other, and the save icon grows (feed-video/motion). */
  pressedIcon?: ReactNode
  /** The class of the button. */
  className?: string
}

export function FeedAction({ icon, count, pressed, pressedIcon, onClick, ...props }: FeedActionProps) {
  const emit = useMoment('feed-video')
  const button = (
    <MediaButton
      look="bare"
      aria-pressed={pressed}
      {...props}
      icon={pressedIcon ? <IconChange icons={{ off: icon, on: pressedIcon }} shown={pressed ? 'on' : 'off'} /> : icon}
      quiet={pressed !== undefined}
      onClick={(event) => {
        if (pressed !== undefined) emit('toggle', pressed ? 'off' : 'on')
        onClick?.(event)
      }}
    />
  )
  if (count === undefined || count === null)
    return (
      <span data-part="action" className={action}>
        {button}
      </span>
    )
  return (
    <span data-part="action" className={actionWithCount}>
      {button}
      <span aria-hidden="true" data-part="count" className={actionCount}>
        {count}
      </span>
    </span>
  )
}
