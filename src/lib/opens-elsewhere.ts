// The click on a link of a component that also changes its own state, for example a destination or a page.
import type { MouseEvent } from 'react'

/**
 * True for a click that opens the link in a different window or tab. It does not change this page, thus the component does not
 * change its state. An element with no href, for example a button, has only one click.
 */
export const opensElsewhere = (event: MouseEvent<HTMLElement>): boolean =>
  event.currentTarget.hasAttribute('href') && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
