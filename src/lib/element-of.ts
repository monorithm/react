import { Children, isValidElement, type ReactElement } from 'react'

/**
 * The element of the app, for a component that reads its props. A server component can give a lazy node in its place, for
 * example in a long list, and this node has no props. React takes the element out of it, as in Base UI.
 *
 * React also gives a new key to the element. A lazy node and its element get the same key: the control stays in the page, with
 * its focus, when the next render gives the one in place of the other.
 */
export function elementOf(control: ReactElement): ReactElement {
  const [element, ...others] = Children.toArray(control)
  // Without this text, the second control is not in the page, and nothing tells it.
  if (!isValidElement(element) || others.length > 0) throw new Error('Give one element as the control, for example one Button.')
  return element
}
