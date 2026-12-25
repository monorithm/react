// The captions of a video (video-player/captions). The browser reads the file and gives each text at its time, and the
// player shows the text in its own panel. Thus the captions have the look of the language on each browser.
import { type RefObject, useEffect, useState } from 'react'

/** The text of a cue with no marks. */
const textOf = (cue: TextTrackCue): string => {
  const { text = '', getCueAsHTML } = cue as Partial<VTTCue>
  return getCueAsHTML ? (getCueAsHTML.call(cue).textContent ?? '') : text
}

/**
 * The text at the current time, or an empty text.
 * @param on The user set the captions on. The browser loads the file only then.
 * @param system The system shows the video with its own player. It then shows the captions too.
 */
export function useCaptions(ref: RefObject<HTMLTrackElement | null>, src: string | undefined, on: boolean, system: boolean): string {
  const [text, setText] = useState('')
  useEffect(() => {
    const track = ref.current?.track
    if (!track) return
    track.mode = on ? (system ? 'showing' : 'hidden') : 'disabled'
    if (!on || system) return
    const read = () => setText(Array.from(track.activeCues ?? [], textOf).join('\n'))
    read()
    track.addEventListener('cuechange', read)
    return () => {
      track.removeEventListener('cuechange', read)
      setText('')
    }
  }, [ref, src, on, system])
  return text
}
