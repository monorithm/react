// The router of an app that imports the entry preroute in its first line. It starts after this entry, and before the first component of
// the package: the page with the sheet loads later. The router of early-router.ts starts after a component.
import '@monorithm/react/preroute'
import type { EarlyRouter } from './early-router'

export const early: Pick<EarlyRouter, 'onStep'> = {}
addEventListener('popstate', () => early.onStep?.())
