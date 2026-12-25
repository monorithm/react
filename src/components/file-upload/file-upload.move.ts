// The new sequence of the File upload (contract: ir/contracts/file-upload.json): by drag, by a selection of the file and
// then of its position, and by the arrow keys. A drag moves the tiles with no new render: the tiles keep their places in
// the document until the release. The CSS gives the springs (file-upload.variants.ts), thus reduced motion applies.
import { type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/** The hold on a touch screen before a drag, in ms. A touch that moves before this time scrolls the page. */
const HOLD = 250

/** The file that the user moves. */
export interface Held {
  id: string
  from: number
  /** The position now. */
  at: number
  drag: boolean
}

export interface MoveHost {
  /** The ids of the sequence. */
  ids: string[]
  move: (id: string, to: number) => void
  emit: (moment: 'drag-start' | 'select' | 'snap') => void
  say: (what: 'picked' | 'moved' | 'put' | 'canceled', id: string, at: number) => void
}

export interface Move {
  held: Held | null
  /** The ids in the sequence that shows. */
  order: string[]
  onPointerDown: (event: ReactPointerEvent<HTMLElement>, id: string) => void
  onSelect: (id: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>, id: string) => void
  /** Runs a change of the list. The tiles go from their old positions to their new positions. */
  glide: (change: () => void) => void
}

const moved = (ids: string[], id: string, to: number): string[] => {
  const rest = ids.filter((other) => other !== id)
  return [...rest.slice(0, to), id, ...rest.slice(to)]
}

const tilesOf = (list: HTMLElement): HTMLElement[] => [...list.querySelectorAll<HTMLElement>(':scope > [data-tile]')]

export const tileOf = (list: HTMLElement | null, id: string): HTMLElement | undefined => (list ? tilesOf(list).find((tile) => tile.dataset.tile === id) : undefined)

/** Puts a tile at a distance from its place with no motion. The scale and the shadow of the lift keep their motion. */
function put(tile: HTMLElement, x: number, y: number): void {
  tile.style.transitionDuration = '0s, var(--mono-duration-fast), var(--mono-duration-fast)'
  tile.style.translate = x || y ? `${x}px ${y}px` : ''
}

/** The position of a tile that has no translate. */
interface Slot {
  x: number
  y: number
}

/** One drag: the tile follows the pointer, and the other tiles make space (file-upload/drag). */
class Drag {
  at: number
  private readonly slots: Slot[]
  private readonly tiles: HTMLElement[]
  readonly from: number

  constructor(tiles: HTMLElement[], from: number) {
    this.tiles = tiles
    this.from = from
    this.at = from
    this.slots = tiles.map((tile) => {
      const { x, y } = tile.getBoundingClientRect()
      return { x, y }
    })
  }

  private distance(to: number, from: number): Slot {
    const [a, b] = [this.slots[to], this.slots[from]]
    return a && b ? { x: a.x - b.x, y: a.y - b.y } : { x: 0, y: 0 }
  }

  /** Follows the pointer 1 : 1. True when the position in the sequence changed: the nearest place. */
  follow(x: number, y: number): boolean {
    const tile = this.tiles[this.from]
    if (tile) put(tile, x, y)
    let nearest = this.at
    let least = Number.POSITIVE_INFINITY
    this.slots.forEach((_, i) => {
      const place = this.distance(i, this.from)
      const far = Math.hypot(place.x - x, place.y - y)
      if (far < least) [nearest, least] = [i, far]
    })
    if (nearest === this.at) return false
    this.space(nearest)
    return true
  }

  private space(at: number): void {
    this.at = at
    this.tiles.forEach((tile, i) => {
      if (i === this.from) return
      const place = i > this.from && i <= at ? i - 1 : i < this.from && i >= at ? i + 1 : i
      const { x, y } = this.distance(place, i)
      tile.style.translate = x || y ? `${x}px ${y}px` : ''
    })
  }

  /** The release: the tile goes to its place with spring-sheet. The result is the time in ms, 0 with reduced motion. */
  release(at: number): number {
    this.space(at)
    const tile = this.tiles[this.from]
    if (!tile) return 0
    const { x, y } = this.distance(at, this.from)
    tile.dataset.release = ''
    tile.style.transitionDuration = ''
    // Reduced motion removes the transition, and the time of the style stays.
    const { transitionProperty, transitionDuration } = getComputedStyle(tile)
    const time = transitionProperty === 'none' ? 0 : Number.parseFloat(transitionDuration) * 1000
    tile.style.translate = x || y ? `${x}px ${y}px` : '0px'
    return Number.isFinite(time) ? time : 0
  }

  /** The end: the document gets the new sequence in the same frame in which the tiles lose their distance. */
  end(list: HTMLElement, change: () => void): void {
    for (const tile of this.tiles) {
      put(tile, 0, 0)
      delete tile.dataset.release
    }
    change()
    // The browser must read the positions before the CSS gets the motion back, or the tiles would move again.
    void list.offsetWidth
    for (const tile of this.tiles) tile.style.transitionDuration = ''
  }
}

export function useMove(listRef: RefObject<HTMLUListElement | null>, host: MoveHost): Move {
  const [held, setHeld] = useState<Held | null>(null)
  /**
   * The drag in progress. follows: the tile follows the pointer. stop: the end comes now. forget: the tiles go back to
   * their places, and the sequence does not change.
   */
  const active = useRef<{ follows: boolean; stop: () => void; forget: () => void } | null>(null)
  /** The click at the end of a drag is not a selection. */
  const ignoreClick = useRef(false)
  const latest = useRef({ host, held })
  useLayoutEffect(() => {
    latest.current = { host, held }
  })

  const key = host.ids.join(' ')
  const at = held && !held.drag && host.ids.includes(held.id) ? held : null
  const order = at ? moved(host.ids, at.id, Math.min(at.at, host.ids.length - 1)) : host.ids

  // A file came or went during a move: the move stops, because the positions are not correct.
  const known = useRef(key)
  useLayoutEffect(() => {
    if (known.current === key) return
    known.current = key
    active.current?.forget()
    setHeld((h) => (h && !host.ids.includes(h.id) ? null : h))
  })
  useEffect(() => () => active.current?.forget(), [])

  // A touch that holds a tile must not scroll the page. React adds passive listeners, thus this one is direct. The list
  // is there only when the sequence has a file.
  const listed = host.ids.length > 0
  useEffect(() => {
    if (!listed) return
    const list = listRef.current
    const stay = (event: Event) => {
      if (active.current?.follows) event.preventDefault()
    }
    list?.addEventListener('touchmove', stay, { passive: false })
    return () => list?.removeEventListener('touchmove', stay)
  }, [listRef, listed])

  const glide = (change: () => void) => {
    const list = listRef.current
    if (!list) return change()
    const before = new Map(tilesOf(list).map((tile) => [tile, tile.getBoundingClientRect()]))
    flushSync(change)
    const tiles = tilesOf(list)
    for (const tile of tiles) put(tile, 0, 0)
    // First all the reads, then all the writes: the browser calculates the layout one time.
    const steps = tiles.map((tile) => [tile, before.get(tile), tile.getBoundingClientRect()] as const)
    for (const [tile, old, now] of steps) if (old) put(tile, old.x - now.x, old.y - now.y)
    void list.offsetWidth
    for (const tile of tiles) {
      tile.style.transitionDuration = ''
      tile.style.translate = ''
    }
  }

  // The user leaves the list: the file stays in the position that shows (file-upload/tap).
  const picked = held !== null && !held.drag
  useEffect(() => {
    if (!picked) return
    const leave = (event: Event) => {
      if (event.target instanceof Node && !listRef.current?.contains(event.target)) finish()
    }
    document.addEventListener('pointerdown', leave)
    document.addEventListener('focusin', leave)
    return () => {
      document.removeEventListener('pointerdown', leave)
      document.removeEventListener('focusin', leave)
    }
  })

  /** Puts the file in the position that shows. */
  const finish = () => {
    if (!held) return
    const { id } = held
    const to = order.indexOf(id)
    setHeld(null)
    host.move(id, to)
    host.emit('snap')
    host.say('put', id, to)
  }

  const onSelect = (id: string) => {
    if (ignoreClick.current) {
      ignoreClick.current = false
      return
    }
    if (held?.id === id) return finish()
    const target = order.indexOf(id)
    if (!held) {
      setHeld({ id, from: target, at: target, drag: false })
      host.emit('drag-start')
      host.say('picked', id, target)
      return
    }
    // file-upload/tap: the second selection is the position.
    const { id: file } = held
    glide(() => {
      setHeld(null)
      host.move(file, target)
    })
    host.emit('snap')
    host.say('put', file, target)
    tileOf(listRef.current, file)?.querySelector<HTMLElement>('[data-part="handle"]')?.focus({ preventScroll: true })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, id: string) => {
    // A key that the user holds down gives one selection only.
    if (event.repeat && event.key === 'Enter') event.preventDefault()
    if (!held || held.drag) return
    if (event.key === 'Escape') {
      // Escape puts the file back, and does not close a dialog around the upload.
      event.preventDefault()
      event.stopPropagation()
      glide(() => setHeld(null))
      host.say('canceled', held.id, held.from)
      return
    }
    const list = listRef.current
    if (!list || held.id !== id || !event.key.startsWith('Arrow')) return
    event.preventDefault()
    const last = host.ids.length - 1
    const now = order.indexOf(id)
    // file-upload/direction: in right-to-left, the next position is at the left.
    const next = getComputedStyle(list).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const tiles = tilesOf(list).slice(0, last + 1)
    const row = tiles.filter((tile) => tile.offsetTop === tiles[0]?.offsetTop).length
    const step = event.key === 'ArrowDown' ? row : event.key === 'ArrowUp' ? -row : event.key === next ? 1 : -1
    const to = Math.min(last, Math.max(0, now + step))
    if (to === now) return
    glide(() => setHeld({ ...held, at: to }))
    tileOf(list, id)?.scrollIntoView?.({ block: 'nearest' })
    host.emit('select')
    host.say('moved', id, to)
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    // A second finger does not stop the drag of the first one.
    if (!event.isPrimary) return
    ignoreClick.current = false
    // A release that is in progress ends now.
    active.current?.stop()
    const list = listRef.current
    const from = latest.current.host.ids.indexOf(id)
    if (!list || latest.current.held || event.button !== 0 || from < 0) return
    const { pointerId } = event
    const touch = event.pointerType === 'touch'
    const slop = Number.parseFloat(getComputedStyle(list).getPropertyValue('--mono-file-upload-drag-slop')) || 8
    /** The position of the pointer in the list. The page, or a box around the list, can scroll during the drag. */
    const inList = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
      const { x, y } = list.getBoundingClientRect()
      return { x: clientX - x, y: clientY - y }
    }
    let last: { clientX: number; clientY: number } = event
    let start = inList(last)
    let drag: Drag | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    // A sheet around the upload also follows the pointer. From the start of the drag until the release, the pointer is for
    // the file only, also when Escape ends the drag before the release.
    const keep = (e: PointerEvent) => {
      if (e.pointerId === pointerId) e.stopPropagation()
    }
    const free = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      window.removeEventListener('pointermove', keep, true)
      window.removeEventListener('pointerup', free, true)
      window.removeEventListener('pointercancel', free, true)
    }
    const begin = () => {
      window.addEventListener('pointermove', keep, true)
      window.addEventListener('pointerup', free, true)
      window.addEventListener('pointercancel', free, true)
      clearTimeout(timer)
      start = inList(last)
      drag = new Drag(tilesOf(list).slice(0, latest.current.host.ids.length), from)
      ignoreClick.current = true
      active.current = { follows: true, stop: () => end(from), forget }
      setHeld({ id, from, at: from, drag: true })
      latest.current.host.emit('drag-start')
    }
    const listen = () => {
      window.addEventListener('pointermove', follow, true)
      window.addEventListener('scroll', trace, true)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', cancel)
      window.addEventListener('keydown', escape, true)
      window.addEventListener('contextmenu', noMenu)
    }
    const deafen = () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', follow, true)
      window.removeEventListener('scroll', trace, true)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('contextmenu', noMenu)
    }
    /** The drag ends, and the file has its position. */
    const end = (to: number) => {
      deafen()
      active.current = null
      ignoreClick.current = false
      drag?.end(list, () =>
        flushSync(() => {
          setHeld(null)
          latest.current.host.move(id, to)
        }),
      )
      drag = null
    }
    const forget = () => {
      deafen()
      active.current = null
      drag?.end(list, () => {})
      drag = null
      setHeld(null)
    }
    const release = (put: boolean) => {
      deafen()
      if (!drag) return
      const to = put ? drag.at : from
      const time = drag.release(to)
      timer = setTimeout(() => end(to), time)
      active.current = { follows: false, stop: () => end(to), forget }
      const { emit, say } = latest.current.host
      if (put) emit('snap')
      say(put ? 'put' : 'canceled', id, to)
    }
    /** The tile goes to the pointer, and the other tiles make space. */
    const trace = () => {
      const now = inList(last)
      if (!drag?.follow(now.x - start.x, now.y - start.y)) return
      setHeld({ id, from, at: drag.at, drag: true })
      latest.current.host.emit('select')
    }
    const follow = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      last = { clientX: e.clientX, clientY: e.clientY }
      if (drag) return trace()
      const now = inList(last)
      if (Math.hypot(now.x - start.x, now.y - start.y) < slop) return
      // A touch that moves before the hold scrolls the page.
      if (touch) return deafen()
      e.stopPropagation()
      begin()
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId === pointerId) release(true)
    }
    const cancel = (e: PointerEvent) => {
      if (e.pointerId === pointerId) release(false)
    }
    const escape = (e: globalThis.KeyboardEvent) => {
      if (!drag || e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      release(false)
    }
    // A long press on a phone opens a menu. It must not open on a tile that the user holds.
    const noMenu = (e: Event) => {
      if (touch) e.preventDefault()
    }
    listen()
    if (touch) timer = setTimeout(begin, HOLD)
  }

  return { held, order, onPointerDown, onSelect, onKeyDown, glide }
}
