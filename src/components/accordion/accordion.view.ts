// The header of the press stays in the window (contract: accordion, the clause accordion/in-view).

/** Base UI starts the change of the height in one of the first frames after the press. */
const FIRST_FRAMES = 4

/**
 * Call it when the user opens a section below an open one. The open section closes, and the header of the press moves up.
 * In each frame of the change, the page scrolls only as much as is necessary: the header goes to the top edge of the
 * window and stays there. scrollIntoView obeys the scroll padding of the page, for example below an app bar.
 */
export function keepInView(header: HTMLElement, panels: readonly HTMLElement[]): void {
  let frame = 0
  const follow = () => {
    header.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
    frame += 1
    if (frame < FIRST_FRAMES || panels.some((panel) => (panel.getAnimations?.().length ?? 0) > 0)) requestAnimationFrame(follow)
  }
  requestAnimationFrame(follow)
}
