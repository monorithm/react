// The parts that show on a photo or on a video: a round button, a flat button for a bar, and a pill for a label. The
// file upload, the gallery, the players, and the feed video use them. Their colors (color.media) are the same in the two
// themes, because a picture does not change with the theme.
import { Button as Base } from '@base-ui/react/button'
import type { MouseEvent, ReactNode, Ref } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import type { ButtonNativeProps } from '../button/button'
import { buttonBase } from '../button/button.variants'
import { useIconTip } from '../tooltip/tooltip.tip'

/**
 * The focus ring on a picture: the color of the text on media, with the dark shade between the ring and the control. Thus
 * the ring is visible on a light picture and on a dark picture.
 */
const RING =
  '[--mono-color-role-ring:var(--media-button-ring,var(--mono-color-media-fg))] focus-visible:shadow-[0_0_0_var(--mono-focus-ring-offset)_var(--media-button-gap,var(--mono-color-media-shade))]'

/**
 * With forced colors, the parts on a picture keep their colors: the theme of the system does not change a picture, and it
 * removes the scrim and the ring.
 */
const ON_PICTURE = 'forced-colors:forced-color-adjust-none'

const looks = {
  /** A dark circle below the icon, thus the icon is visible on each picture. */
  round: `[--btn-fill:var(--mono-color-media-scrim)] [--btn-fill-hover:var(--mono-color-media-shade)] rounded-mono-full ${ON_PICTURE}`,
  /** A control in a bar that has its own shade. */
  flat: `[--btn-fill-hover:var(--mono-color-media-hover)] [--btn-fill-pressed:var(--mono-color-media-selected)] rounded-mono-md aria-pressed:[--btn-fill:var(--mono-color-media-selected)] ${ON_PICTURE}`,
  /**
   * An icon with no fill at rest. The parent gives the scrim. When the control is next to the picture and not on it, the
   * parent gives the colors of the page: --media-button-color, -hover, -pressed, -ring, and -gap. A control that is not
   * round has its own radius: --media-button-radius.
   */
  bare: '[--btn-fill-hover:var(--media-button-hover,var(--mono-color-media-hover))] [--btn-fill-pressed:var(--media-button-pressed,var(--mono-color-media-selected))] rounded-[var(--media-button-radius,var(--mono-radius-full))]',
}

export interface MediaButtonProps extends ButtonNativeProps {
  /** The accessible name: the action. A tip shows it at hover and at keyboard focus (icon-button/tooltip). */
  label: string
  icon: ReactNode
  look?: keyof typeof looks
  disabled?: boolean
  /** True when the parent emits a different moment, for example toggle. */
  quiet?: boolean
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /**
   * The parent gives the sizes from its geometry: --media-button-size and --media-button-icon. It can also give a space
   * below the icon, for example for a number: --media-button-below.
   */
  className?: string
  ref?: Ref<HTMLButtonElement>
}

export function MediaButton({ label, icon, look = 'round', disabled, quiet, onClick, className, ...native }: MediaButtonProps) {
  const emit = useMoment('icon-button')
  const { native: attributes, tip } = useIconTip(label, native)
  return (
    <>
      <Base
        {...attributes}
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
          'inline-flex h-[calc(var(--media-button-size)+var(--media-button-below,0px))] w-(--media-button-size) px-0 pt-0 pb-[var(--media-button-below,0px)] [--btn-border-width:0px] [--btn-label:var(--media-button-color,var(--mono-color-media-fg))] [--btn-press:var(--mono-scale-press-icon)]',
          looks[look],
          RING,
          className,
        )}
      >
        <span aria-hidden="true" data-part="icon" className="inline-flex size-(--media-button-icon) shrink-0 items-center justify-center [&>svg]:size-full">
          {icon}
        </span>
      </Base>
      {tip}
    </>
  )
}

/**
 * The focus ring at the inner edge of a picture that covers the full width: a ring out of the picture does not show. It is
 * an empty element above the picture and its parts. The dark shade on its two sides keeps it visible on a light picture.
 * The parent shows it with --edge-ring:block.
 */
export const edgeRing = [
  'pointer-events-none absolute inset-0 rounded-[inherit] [display:var(--edge-ring,none)]',
  'shadow-[inset_0_0_0_calc(var(--mono-focus-ring-width)+2*var(--mono-focus-ring-offset))_var(--mono-color-media-shade)]',
  'outline-solid outline-(length:--mono-focus-ring-width) outline-mono-media-fg -outline-offset-[calc(var(--mono-focus-ring-width)+var(--mono-focus-ring-offset))]',
  ON_PICTURE,
].join(' ')

/** A label on a picture. The parent gives the sizes from its geometry: --media-pill-height and --media-pill-padding. */
export const mediaPill =
  'inline-flex min-h-(--media-pill-height) items-center whitespace-nowrap rounded-mono-full bg-mono-media-scrim px-(--media-pill-padding) font-mono-strong text-mono-micro text-mono-media-fg tabular-nums'
