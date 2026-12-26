// The router of an app that loads each page at its first visit. It starts after the first page, which has a button of the package,
// and before the page with the first sheet. Chrome calls the listeners of the window in the order of their registration, thus this
// listener is before each listener that the module of the sheet adds.
import { Button } from '@monorithm/react/components/button/button'

export interface EarlyRouter {
  first: typeof Button
  /** What the router does at a popstate. */
  onStep?: () => void
}

export const early: EarlyRouter = { first: Button }
addEventListener('popstate', () => early.onStep?.())
