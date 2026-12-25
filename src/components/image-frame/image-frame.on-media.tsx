// The parts that show on a photo or on a video: a round button, a flat button for a bar, and a pill for a label. The
// file upload, the gallery, the players, and the feed video use them. Their colors (color.media) are the same in the two
// themes, because a picture does not change with the theme.
import { Button as Base } from '@base-ui/react/button'
import type { MouseEvent, ReactNode, Ref } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import type { ButtonNativeProps } from '../button/button'
import { buttonBase } from '../button/button.variants'

/**
 * The focus ring on a picture: the color of the text on media, with the dark shade between the ring and the control. Thus
 * the ring is visible on a light picture and on a dark picture.
 */
const RING = '[--mono-color-role-ring:var(--mono-color-media-fg)] focus-visible:shadow-[0_0_0_var(--mono-focus-ring-offset)_var(--mono-color-media-shade)]'

const looks = {
  /** A dark circle below the icon, thus the icon is visible on each picture. */
  round: '[--btn-fill:var(--mono-color-media-scrim)] [--btn-fill-hover:var(--mono-color-media-shade)] rounded-mono-full',
  /** A control in a bar that has its own shade. */
  flat: '[--btn-fill-hover:var(--mono-color-media-hover)] [--btn-fill-pressed:var(--mono-color-media-selected)] rounded-mono-md aria-pressed:[--btn-fill:var(--mono-color-media-selected)]',
}

export interface MediaButtonProps extends ButtonNativeProps {
  /** The accessible name: the action. */
  label: string
  icon: ReactNode
  look?: keyof typeof looks
  disabled?: boolean
  /** True when the parent emits a different moment, for example toggle. */
  quiet?: boolean
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /** The parent gives the sizes from its geometry: --media-button-size and --media-button-icon. */
  className?: string
  ref?: Ref<HTMLButtonElement>
}

export function MediaButton({ label, icon, look = 'round', disabled, quiet, onClick, className, ...native }: MediaButtonProps) {
  const emit = useMoment('icon-button')
  return (
    <Base
      {...native}
      type="button"
      aria-label={label}
      disabled={disabled}
      focusableWhenDisabled
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (!quiet) emit('press')
        onClick?.(event)
      }}
      className={cx(
        buttonBase,
        'inline-flex size-(--media-button-size) p-0 [--btn-border-width:0px] [--btn-label:var(--mono-color-media-fg)] [--btn-press:var(--mono-scale-press-icon)]',
        looks[look],
        RING,
        className,
      )}
    >
      <span aria-hidden="true" data-part="icon" className="inline-flex size-(--media-button-icon) items-center justify-center [&>svg]:size-full">
        {icon}
      </span>
    </Base>
  )
}

/** A label on a picture. The parent gives the sizes from its geometry: --media-pill-height and --media-pill-padding. */
export const mediaPill =
  'inline-flex h-(--media-pill-height) items-center whitespace-nowrap rounded-mono-full bg-mono-media-scrim px-(--media-pill-padding) font-mono-strong text-mono-micro text-mono-media-fg tabular-nums'
