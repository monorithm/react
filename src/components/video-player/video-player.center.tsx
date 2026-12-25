// The spinner at the center of a video. The video player and the feed video use it.
import { cx } from '@monorithm/react/lib/cx'
import { Spinner } from '../progress/progress.spinner'
import { centerSpinner, circle } from './video-player.variants'

/** The parent gives the sizes from its geometry: --media-center-size and --media-center-spinner. */
export function CenterSpinner({ label }: { label: string }) {
  return (
    <span data-part="spinner-place" className={cx(circle, centerSpinner)}>
      <Spinner label={label} />
    </span>
  )
}
