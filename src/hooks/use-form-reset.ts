// The reset of a form, for a field that keeps its value in React. The browser resets only the native controls.
import { type RefObject, useEffect, useReducer, useRef } from 'react'
import { flushSync } from 'react-dom'

/** The document, or the shadow root that has the field: the event submit and the event reset do not go out of a shadow root. */
export function treeOf(element: Element | null): Document | ShadowRoot {
  const root = element?.getRootNode()
  // An app can also render the field into a fragment, and add the content of the fragment to the document after that.
  return root && 'host' in root ? (root as ShadowRoot) : (element?.ownerDocument ?? document)
}

/** The form of the control, as the browser finds it: the form with the id of the property form, else the form around it. */
function ownerOf(element: Element | null, form: string | undefined): Element | null {
  if (form !== undefined) return treeOf(element).getElementById(form)
  return element?.closest('form') ?? null
}

/** For each reset: the functions that read the fields before the first field changes. */
const reads = new WeakMap<Event, (() => void)[]>()

/**
 * Calls onReset after a reset of the form of the field. In onReset, bring the value back to defaultValue, and tell the app
 * with onValueChange if the value changed.
 *
 * - ref: an element of the field that is always in the document, for example the hidden input or the root.
 * - form: the property form of the field, for a field that is outside its form.
 * - read: gives the value of the field. Then the argument of onReset is true if the app gave the field a different value in
 *   its own handler of the reset. The value of the app stays: do not change it.
 *
 * The sequence: the event reset comes before the browser resets the native controls, and the app can stop the reset with
 * preventDefault. Thus onReset runs in the next task, when the browser is done, and only if the app did not stop the reset.
 * The component then renders again, also when its value is the same. Thus React writes the value to the native controls: the
 * browser set a native select to its first option, because React does not write the attribute selected.
 */
export function useFormReset(ref: RefObject<Element | null>, onReset: (setByApp: boolean) => void, form?: string, read?: () => unknown): void {
  const [, renderAgain] = useReducer((count: number) => count + 1, 0)
  const latest = useRef({ onReset, form, read })
  useEffect(() => {
    latest.current = { onReset, form, read }
  })
  useEffect(() => {
    let mounted = true
    // The listener is on the document, or on the shadow root that has the field. Thus a form that comes later, or a field that
    // moves in the same tree, needs no new listener. The capture phase sees the event also when the app stops its propagation.
    const listen = (event: Event) => {
      if (event.target !== ownerOf(ref.current, latest.current.form)) return
      // The handler of the app runs after this function. All the fields read their values again before the first field
      // changes: a change that comes from the reset of a different field is not a change of the handler.
      const before = latest.current.read?.()
      let setByApp = false
      const all = reads.get(event) ?? []
      reads.set(event, all)
      all.push(() => {
        setByApp = !Object.is(before, latest.current.read?.())
      })
      setTimeout(() => {
        for (const readAgain of all.splice(0)) readAgain()
        if (!mounted || event.defaultPrevented) return
        // Each field renders before the next field resets. Thus the handler of an app that copies the values of the last
        // render, for example setValues({ ...values, name }), sees the change of the field before it.
        flushSync(() => {
          latest.current.onReset(setByApp)
          renderAgain()
        })
      })
    }
    const root = treeOf(ref.current)
    root.addEventListener('reset', listen, true)
    return () => {
      mounted = false
      root.removeEventListener('reset', listen, true)
    }
  }, [ref])
}
