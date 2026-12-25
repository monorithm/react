// The active command stays the same command when the commands change (contract: command-menu, the clause
// command-menu/keyboard). Base UI keeps the place of the active command in the list, and not the command: when a group comes
// above it, a different command is at this place, and Enter does the wrong one.
import { type RefObject, useLayoutEffect, useRef } from 'react'

interface ActiveCommandOptions {
  list: RefObject<HTMLElement | null>
  /** The ids of the commands on the screen, from the top. */
  ids: readonly string[]
  query: string
  /** false: a server finds the commands. Thus the commands of a new query come some time after the query. */
  filter: boolean
  loading: boolean
}

/**
 * Makes a command active. Base UI has no property for it, but a move of the pointer on a command does it. WebKit gives
 * an event with no distance when only the page moves, and Base UI ignores it.
 */
function activate(command: HTMLElement): void {
  command.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: 1 }))
  command.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
}

/** Gives a function for the command that the user makes active, with the keyboard or with the pointer. */
export function useActiveCommand({ list, ids, query, filter, loading }: ActiveCommandOptions): (id: string) => void {
  const kept = useRef<string | undefined>(ids[0])
  /** The query is new, and the answer of the server did not come. Then the first command of the answer becomes active. */
  const waits = useRef(!filter)
  const moves = useRef(false)
  const before = useRef({ ids, query })
  useLayoutEffect(() => {
    const was = before.current
    before.current = { ids, query }
    const typed = query !== was.query
    if (typed) waits.current = !filter
    if (!typed && ids.length === was.ids.length && ids.every((id, i) => id === was.ids[i])) {
      if (!loading) waits.current = false
      return
    }
    // A command that is not in the list any more has the index -1.
    const index = typed || waits.current ? 0 : Math.max(0, ids.indexOf(kept.current as string))
    if (!typed) waits.current &&= loading
    kept.current = ids[index]
    // Base UI counts its items again after this effect, and before the browser paints.
    queueMicrotask(() => {
      const command = list.current?.querySelectorAll<HTMLElement>('[role="option"]')[index]
      if (!command || command.hasAttribute('data-highlighted')) return
      moves.current = true
      activate(command)
      moves.current = false
    })
  })
  return (id) => {
    if (moves.current) return
    kept.current = id
    waits.current = false
  }
}
