// The length of a video that does not start, below the play icon (feed-video/quiet). In a low picture, for example on a
// phone in landscape, the information comes up to this place. The length then does not show, and the information does.
import { useLayoutEffect, useRef, useState } from 'react'
import { mediaPill } from '../image-frame/image-frame.on-media'
import { lengthPlace } from './feed-video.variants'

export interface LengthProps {
  /** The id for the description of the picture: assistive technology tells the length also when it does not show. */
  id: string
  text: string
  /** True when the post has information. */
  informed: boolean
}

export function Length({ id, text, informed }: LengthProps) {
  const label = useRef<HTMLSpanElement>(null)
  const [covered, setCovered] = useState(false)
  useLayoutEffect(() => {
    const own = label.current
    const picture = own?.closest('[data-part=picture]')
    const information = picture?.querySelector('[data-part=information]')
    if (!own || !picture || !information || typeof ResizeObserver === 'undefined') return setCovered(false)
    // The first element in the information is the text. The part above it is the soft edge of the shade.
    const top = () => information.firstElementChild?.getBoundingClientRect().top ?? Infinity
    const observer = new ResizeObserver(() => setCovered(top() < own.getBoundingClientRect().bottom))
    observer.observe(picture)
    observer.observe(information)
    return () => observer.disconnect()
  }, [informed])
  return (
    <span data-covered={covered ? '' : undefined} className={lengthPlace}>
      <span ref={label} id={id} data-part="length" className={mediaPill}>
        {text}
      </span>
    </span>
  )
}
