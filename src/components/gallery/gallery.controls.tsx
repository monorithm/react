// The photo type and the arrows that the Gallery and its viewer share (contract: ir/contracts/gallery.json).
import { IconChevronRight } from '@monorithm/react/icons'
import { MediaButton } from '../image-frame/image-frame.on-media'
import type { GalleryMessages } from './gallery.messages'
import { next, previous } from './gallery.variants'

export interface GalleryPhoto {
  /** The address of the photo. */
  src: string
  /** The sizes of the photo, for example "bag-480.jpg 480w, bag-1920.jpg 1920w". The viewer uses the largest one. */
  srcSet?: string
  /** The address of the small photo, 160 px wide. */
  thumbnail?: string
  /** What the photo shows, for example "Side with the zipper". The default is the title and the position. */
  alt?: string
}

/** gallery/arrows: at the first and at the last photo, one arrow is disabled and keeps the focus. */
export function Arrows({ index, count, messages, onGo }: { index: number; count: number; messages: GalleryMessages; onGo: (index: number) => void }) {
  if (count < 2) return null
  return (
    <>
      <span className={previous}>
        {/* The set has one arrow head. It has a mirror in right-to-left, and this one has a turn in each direction. */}
        <MediaButton label={messages.previous} icon={<IconChevronRight className="rotate-180" />} data-part="previous" disabled={index === 0} onClick={() => onGo(index - 1)} />
      </span>
      <span className={next}>
        <MediaButton label={messages.next} icon={<IconChevronRight />} data-part="next" disabled={index === count - 1} onClick={() => onGo(index + 1)} />
      </span>
    </>
  )
}

