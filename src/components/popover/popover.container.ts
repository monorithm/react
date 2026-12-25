// The container of the task: the popover at the trigger, or the bottom sheet (popover/phone).
import { useState, useSyncExternalStore } from 'react'

export type PopoverContainer = 'popover' | 'sheet'

const never = () => () => {}

/**
 * False on the server and in the hydration, then true. The server does not know the window, thus the popover opens at the
 * client, with the correct container.
 */
export const useClient = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  )

/**
 * The container of this opening. It changes only at the next opening: a different container mounts the content again, and
 * the text that the user typed goes away. Thus a phone that turns keeps the open popover.
 */
export function useContainer(wanted: PopoverContainer, open: boolean): PopoverContainer {
  const [last, setLast] = useState({ open, container: wanted })
  const container = open && !last.open ? wanted : last.container
  if (open !== last.open) setLast({ open, container })
  return container
}
