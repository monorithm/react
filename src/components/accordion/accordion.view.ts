// The window follows the sections (contract: accordion, the clause accordion/in-view). When a section closes, the page
// below its header moves up by the height of its content.
import { type RefObject, useLayoutEffect, useRef } from 'react'

/** The own part of a section. An accordion in the content of the section has the same parts, but they come later. */
export const partOf = (section: Element | undefined, part: 'header' | 'content') => section?.querySelector<HTMLElement>(`[data-part="${part}"]`)

/** Base UI starts the change of the height in one of the first frames after the press. */
const FIRST_FRAMES = 4

/**
 * Call it when a section closes above the header, or when the section of the header closes. In each frame of the change, the
 * page scrolls only as much as is necessary: the header goes to the top edge of the window and stays there. scrollIntoView
 * obeys the scroll padding of the page, for example below an app bar.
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

/** True when the user sees a part of the element: in the window, and in each box around it that scrolls or cuts its content. */
function isSeen(element: Element): boolean {
  const { body, documentElement } = element.ownerDocument
  const edges = element.getBoundingClientRect()
  let top = Math.max(edges.top, 0)
  let bottom = Math.min(edges.bottom, documentElement.clientHeight)
  for (let box = element.parentElement; box && box !== body && box !== documentElement; box = box.parentElement) {
    if (getComputedStyle(box).overflowY === 'visible') continue
    const around = box.getBoundingClientRect()
    top = Math.max(top, around.top)
    bottom = Math.min(bottom, around.bottom)
  }
  return bottom > top
}

/** The section that the user opened or closed last: with its header, or with the search of the browser. */
export interface AskedSection {
  value: string
  press: boolean
}

/**
 * Keeps one header in the window when a section closes. The app can close it some time after the press, for example when it
 * gets the content first. Thus the decision comes at the change, and not at the press.
 *
 * - The user pressed a header, and still sees it: this header stays in the window.
 * - The app closes the section that the user sees, for example with a button "Next" at its end: the header of this section
 *   comes into the window, and the section that opens is below it.
 *
 * Write each action of the user into the ref that this hook gives.
 */
export function useSectionInView(root: RefObject<HTMLElement | null>, values: readonly string[], open: readonly string[]): RefObject<AskedSection | null> {
  const asked = useRef<AskedSection | null>(null)
  const before = useRef(open)
  // The panels still have their height from before the change.
  useLayoutEffect(() => {
    const was = before.current
    before.current = open
    if (was === open) return
    const changed = (value: string) => was.includes(value) !== open.includes(value)
    const user = asked.current && changed(asked.current.value) ? asked.current : null
    if (user) asked.current = null
    // The browser moves the page to the text that it found.
    if (user && !user.press) return
    const sections = [...(root.current?.children ?? [])]
    const closed = values.flatMap((value, i) => (was.includes(value) && changed(value) ? i : []))
    const keep = (index: number) => {
      const header = partOf(sections[index], 'header')
      if (header) keepInView(header, sections.flatMap((section) => partOf(section, 'content') ?? []))
    }
    const pressed = user ? values.indexOf(user.value) : -1
    const header = partOf(sections[pressed], 'header')
    if (header && isSeen(header)) {
      // Only a section above the header moves it.
      if (closed.some((i) => i < pressed)) keep(pressed)
      return
    }
    const seen = closed.find((i) => sections[i] && isSeen(sections[i]))
    if (seen !== undefined) keep(seen)
  })
  return asked
}
