// The area of the notifications that scrolls, with the motion of a notification that arrives and of one that goes away
// (contract: notification-list/arrival-motion). React changes the list at once, and the motion changes only the look. A
// notification that goes away leaves a picture: a copy that no user and no screen reader can reach. The Web Animations API
// writes no style to the elements. Thus no style stays when a motion ends, or when a new change comes during it.
import { Component, createRef, type ReactNode } from 'react'
import { prefersReducedMotion } from '@monorithm/react/lib/reduced-motion'
import { reducedTime, transitionTime } from '@monorithm/react/lib/timing'
import { tokens } from '@monorithm/react/tokens/values'

const curve = (name: 'easing.in' | 'easing.out' | 'easing.in-out') => `cubic-bezier(${tokens[name].value.join()})`
const EASE_IN = curve('easing.in')
const EASE_OUT = curve('easing.out')
const EASE_IN_OUT = curve('easing.in-out')
const TIME_IN = tokens['duration.base'].value.value
const TIME_OUT = tokens['duration.press'].value.value
const STAGGER = tokens['timing.stagger'].value.value
const STAGGER_MAX = tokens['timing.stagger-max'].value.value

const GROUP = '[data-part="group"]'
const ROW = `${GROUP} > ul > li`

/** The notifications by their id: the box of each one, and the box of its group. */
type Rows = ReadonlyMap<string, { box: HTMLElement; group: HTMLElement }>

/** A group, a notification, or a picture, before the change. */
interface Place {
  /** The id of a notification. */
  id?: string
  box: HTMLElement
  parent: HTMLElement | null
  top: number
  height: number
  opacity: number
}

/** The list before the change. */
interface Before {
  rows: Rows
  /** In the sequence of the list. */
  places: Place[]
  /** The top edge and the bottom edge of the visible part. */
  top: number
  bottom: number
  /** The scroll of the list itself. */
  scroll: number
}

const topOf = (box: Element) => box.getBoundingClientRect().top
/** A transform of a container does not change this height, for example the scale of a popover that opens. */
const heightOf = (box: Element) => Number.parseFloat(getComputedStyle(box).height)
const total = (boxes: readonly { height: number }[]) => boxes.reduce((sum, { height }) => sum + height, 0)

const rowsOf = (area: Element, ids: readonly string[]): Rows =>
  new Map([...area.querySelectorAll<HTMLElement>(`${ROW}:not([data-leaving])`)].map((box, index) => [ids[index] as string, { box, group: box.closest(GROUP) as HTMLElement }]))

/** The visible part of the list. The area, each box around it that scrolls, and the window can cut it. */
function viewOf(area: Element): Pick<Before, 'top' | 'bottom'> {
  const { body, documentElement, scrollingElement } = area.ownerDocument
  const view = { top: 0, bottom: window.innerHeight }
  for (let box: Element | null = area; box && box !== scrollingElement; box = box.parentElement) {
    // The window scrolls in place of the body, but not when the html element has its own overflow.
    const isWindow = box === body && getComputedStyle(documentElement).overflowY === 'visible'
    if (isWindow || !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue
    const { top, bottom } = box.getBoundingClientRect()
    view.top = Math.max(view.top, top + box.clientTop)
    view.bottom = Math.min(view.bottom, bottom)
  }
  return view
}

function lookAt(area: Element, ids: readonly string[]): Before {
  const rows = rowsOf(area, ids)
  const idOf = new Map([...rows].map(([id, { box }]) => [box, id]))
  return {
    rows,
    places: [...area.querySelectorAll<HTMLElement>(`${GROUP}, ${ROW}, [data-leaving]`)].map((box) => ({
      id: idOf.get(box),
      box,
      parent: box.parentElement,
      top: topOf(box),
      height: heightOf(box),
      opacity: Number(getComputedStyle(box).opacity),
    })),
    ...viewOf(area),
    scroll: area.scrollTop,
  }
}

/** The boxes that only the first list has. A group that only this list has is one box: its name comes and goes with its rows. */
function boxesOnlyIn(rows: Rows, others: Rows): HTMLElement[] {
  const groups = new Set([...others.values()].map(({ group }) => group))
  for (const [id, { group }] of rows) if (others.has(id)) groups.add(group)
  const boxes = [...rows].filter(([id]) => !others.has(id)).map(([, { box, group }]) => (groups.has(group) ? box : group))
  return [...new Set(boxes)]
}

const isBefore = (box: Element, other: Element) => (box.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

/** Puts a picture in the place of a box that went away: before the next box of that time, or after the previous one. */
function leavePicture(place: Place, places: readonly Place[]): HTMLElement {
  const picture = place.box.cloneNode(true) as HTMLElement
  for (const old of picture.querySelectorAll('[data-leaving]')) old.remove()
  // The list finds its notifications with these attributes, and the id gives a group its name.
  for (const part of [picture, ...picture.querySelectorAll('[data-part]')]) for (const name of ['data-part', 'data-id', 'id']) part.removeAttribute(name)
  picture.setAttribute('data-leaving', '')
  picture.setAttribute('aria-hidden', 'true')
  picture.inert = true
  const index = places.indexOf(place)
  const isHere = ({ box }: Place) => box.parentElement === place.parent
  const next = places.slice(index).find(isHere)
  const previous = places.slice(0, index).findLast(isHere)
  if (next) next.box.before(picture)
  else if (previous) previous.box.after(picture)
  else place.parent?.prepend(picture)
  return picture
}

function play(area: Element, ids: readonly string[], { rows: oldRows, places, top, bottom, scroll }: Before): void {
  const rows = rowsOf(area, ids)
  /** The box of a notification in the new list. */
  const rowOf = ({ id }: Place) => (id === undefined ? undefined : rows.get(id)?.box)
  const isSeen = (place: { top: number }) => place.top >= top && place.top < bottom
  let isChangedAbove = false

  // The pictures come first. Without them, the browser can compute a layout in which the list is shorter.
  const leaving = boxesOnlyIn(oldRows, rows).flatMap((box) => {
    const place = places.find((old) => old.box === box)
    if (!place) return []
    // The height of the part that the user does not see.
    const above = Math.max(0, top - place.top)
    if (above > 0) isChangedAbove = true
    if (!place.parent?.isConnected || place.height - above < 1 || place.top >= bottom) return []
    place.box = leavePicture(place, places)
    return [{ ...place, above }]
  })
  // The old places, in the sequence of the new list. A notification that goes to a different group has a new box. A group
  // counts only with its first notification: on a new day, for example, the group Yesterday gets other ones.
  const kept = places
    .flatMap((place, index) => {
      const isHere = place.box.isConnected && (!place.box.matches(GROUP) || places[index + 1]?.box.isConnected)
      const box = isHere ? place.box : rowOf(place)
      return box ? [{ ...place, box, first: place.top }] : []
    })
    .sort((a, b) => (isBefore(a.box, b.box) ? -1 : 1))
  // The highest old place of each box and the boxes after it. When a notification goes to a different place in the list, a box
  // that was above a different one is now after it.
  let first = Number.POSITIVE_INFINITY
  for (const place of kept.toReversed()) {
    place.first = first = Math.min(first, place.top)
    if (first < top && first < place.top) isChangedAbove = true
  }
  // A new box opens above all the boxes after it. With no such box, it is an older notification at the end
  // (notification-list/arrival-immediate): it moves no other one, and a motion only delays it.
  const arriving = boxesOnlyIn(rows, oldRows).flatMap((box) => {
    const place = { box, top: kept.find((next) => isBefore(box, next.box))?.first ?? bottom, height: heightOf(box) }
    if (place.top < top) isChangedAbove = true
    return isSeen(place) ? [place] : []
  })
  // The notifications that the user reads.
  const read = kept.filter((place) => isSeen(place) && rowOf(place) === place.box)
  // The scroll of the list takes the part of a box above the visible part at once (see below). Only the other part closes.
  const cut = ({ above }: { above: number }) => (read.length > 0 ? Math.min(above, scroll) : 0)

  // More than one notification is one motion: all the rooms have the same time, from the largest movement of an edge.
  const time = transitionTime(Math.max(total(arriving), leaving.reduce((sum, place) => sum + place.height - cut(place), 0)))
  const wait = leaving.length > 0 ? TIME_OUT : 0
  const isReduced = prefersReducedMotion(area)
  for (const [index, { box, height }] of arriving.entries()) {
    if (isReduced) {
      box.animate({ opacity: [0, 1] }, { duration: reducedTime.in, easing: EASE_OUT })
      continue
    }
    // While the room opens, the user does not see the notification. Thus a press there does nothing.
    const room = { height: ['0px', `${height}px`], pointerEvents: ['none', 'none'] }
    box.animate(room, { delay: wait, duration: time, easing: EASE_IN_OUT, fill: 'backwards' })
    const entrance = { opacity: [0, 1], translate: ['0 var(--mono-notification-list-arrival-distance)', '0 0'] }
    box.animate(entrance, { delay: wait + time + Math.min(index * STAGGER, STAGGER_MAX), duration: TIME_IN, easing: EASE_OUT, fill: 'backwards' })
  }
  for (const place of leaving) {
    const { box, height, opacity } = place
    const margin = `${-cut(place)}px`
    const fade = { opacity: [opacity, 0], marginTop: [margin, margin] }
    const exit = box.animate(fade, { duration: isReduced ? reducedTime.out : TIME_OUT, easing: EASE_IN, fill: 'forwards' })
    const room = { height: [`${height}px`, '0px'], marginTop: [margin, '0px'] }
    const last = isReduced ? exit : box.animate(room, { delay: wait, duration: time, easing: EASE_IN_OUT, fill: 'both' })
    last.onfinish = () => box.remove()
  }

  // notification-list/arrival-place: after a change above the visible part, the notifications that the user reads keep their
  // place, and only a room that opened in the visible part moves them. Not each browser does this by itself. Only the list
  // scrolls: the page around it can show different content that the user reads. The middle one of the movements counts: a
  // notification that goes to a different place in the list does not change it.
  if (!isChangedAbove) return
  const opened = (place: number) => (isReduced ? total(arriving.filter((room) => room.top <= place)) : 0)
  const moves = read.map((place) => topOf(place.box) - place.top - opened(place.top)).sort((a, b) => Math.abs(a) - Math.abs(b))
  const distance = moves[Math.floor((moves.length - 1) / 2)] ?? 0
  if (Math.abs(distance) >= 1) area.scrollBy({ top: distance, behavior: 'instant' })
}

interface NotificationAreaProps {
  /** The ids of the notifications, in the sequence of the list. */
  ids: readonly string[]
  className: string
  children: ReactNode
}

/**
 * Only a class gets the page before React changes it (getSnapshotBeforeUpdate). The motion starts before the hooks of the
 * content. Thus the pictures are in the layout when the focus moves.
 *
 * There is a motion only when the list still shows a notification of the last render. A notification that goes to a
 * different group did not arrive. At midnight, for example, only the name of the group above it changes.
 */
export class NotificationArea extends Component<NotificationAreaProps> {
  private readonly area = createRef<HTMLDivElement>()

  override getSnapshotBeforeUpdate({ ids: old }: NotificationAreaProps): Before | null {
    const area = this.area.current
    const { ids } = this.props
    const isChanged = old.length !== ids.length || old.some((id, index) => id !== ids[index])
    const next = new Set(ids)
    // Nobody reads the list in a hidden window, which has no frames, or in a hidden area, which has no box. Some environments
    // have no animations. The list then shows its new state at once.
    const isShown = !!area && !area.ownerDocument.hidden && area.getClientRects().length > 0 && typeof area.animate === 'function'
    return isChanged && isShown && old.some((id) => next.has(id)) ? lookAt(area, old) : null
  }

  override componentDidUpdate(_old: NotificationAreaProps, _state: unknown, before: Before | null) {
    if (this.area.current && before) play(this.area.current, this.props.ids, before)
  }

  override render() {
    return (
      <div ref={this.area} data-part="scroll" className={this.props.className}>
        {this.props.children}
      </div>
    )
  }
}
