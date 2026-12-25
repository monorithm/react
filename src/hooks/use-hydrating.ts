// The hydration: React takes the HTML of the server and makes it a running page.
import { useSyncExternalStore } from 'react'

const never = () => () => {}

/**
 * true on the server and in the first render of a component that React hydrates. false in each other render. Use it for a
 * component that the server cannot render completely, because it does not know the window of the user.
 */
export const useHydrating = (): boolean =>
  useSyncExternalStore(
    never,
    () => false,
    () => true,
  )
