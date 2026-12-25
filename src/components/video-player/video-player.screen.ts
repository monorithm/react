// The full screen and the picture in picture of the player (video-player/full-screen). The full screen shows the complete
// player. A phone that has no full screen for a page opens the video in the player of the system.
import { type RefObject, useEffect, useState } from 'react'

interface SystemVideo extends HTMLVideoElement {
  /** The full screen of the system on a phone: only the video, with the controls of the system. */
  webkitEnterFullscreen?: () => void
}

export interface Screen {
  /** The player is on the full screen. */
  full: boolean
  /** The system shows the video, on its full screen or in a small window. The captions of the page are not there. */
  system: boolean
  /** What the device can do. */
  canFull: boolean
  canFloat: boolean
  toggleFull: () => void
  toggleFloat: () => void
}

/** The browser refuses a request that does not come from the user, or that comes before the video loads. */
const ignore = () => undefined

export function useScreen(root: RefObject<HTMLElement | null>, video: RefObject<SystemVideo | null>): Screen {
  const [full, setFull] = useState(false)
  const [system, setSystem] = useState(false)
  // The server shows the two controls. The device then removes a control that it cannot use.
  const [can, setCan] = useState({ full: true, float: true })

  useEffect(() => {
    const el = video.current
    setCan({
      full: document.fullscreenEnabled === true || typeof el?.webkitEnterFullscreen === 'function',
      float: document.pictureInPictureEnabled === true && typeof el?.requestPictureInPicture === 'function',
    })
    const onFull = () => setFull(document.fullscreenElement !== null && document.fullscreenElement === root.current)
    const begin = () => setSystem(true)
    const end = () => setSystem(false)
    const events = [
      ['webkitbeginfullscreen', begin],
      ['webkitendfullscreen', end],
      ['enterpictureinpicture', begin],
      ['leavepictureinpicture', end],
    ] as const
    document.addEventListener('fullscreenchange', onFull)
    for (const [name, listener] of events) el?.addEventListener(name, listener)
    return () => {
      document.removeEventListener('fullscreenchange', onFull)
      for (const [name, listener] of events) el?.removeEventListener(name, listener)
    }
  }, [root, video])

  const toggleFull = () => {
    if (document.fullscreenElement && document.fullscreenElement === root.current) return void document.exitFullscreen().catch(ignore)
    if (document.fullscreenEnabled) return void root.current?.requestFullscreen().catch(ignore)
    try {
      video.current?.webkitEnterFullscreen?.()
    } catch {
      // The video has no length yet.
    }
  }
  const toggleFloat = () => {
    if (document.pictureInPictureElement && document.pictureInPictureElement === video.current) return void document.exitPictureInPicture().catch(ignore)
    video.current?.requestPictureInPicture?.().catch(ignore)
  }
  return { full, system, canFull: can.full, canFloat: can.float, toggleFull, toggleFloat }
}
