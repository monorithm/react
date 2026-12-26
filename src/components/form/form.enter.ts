// Enter in a field of a form (contract: form, clause form/enter).
import { type RefObject, useEffect } from 'react'
import { treeOf } from '@monorithm/react/hooks/use-form-reset'

/** At Enter, these inputs do their own action. */
const OWN_ACTION = '[type="button"], [type="submit"], [type="reset"], [type="image"], [type="file"], [type="color"]'

/**
 * Enter is the same as a press on the primary action. The browser presses the first button that sends the form, and this can
 * be a different action, for example "Save as a draft". It does nothing if this button is disabled.
 */
export function useEnter(root: RefObject<HTMLFormElement | null>, primary: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const press = (event: Event) => {
      const { key, target, defaultPrevented, isComposing, keyCode } = event as KeyboardEvent
      // The code 229: the input method editor uses this Enter.
      if (key !== 'Enter' || defaultPrevented || isComposing || keyCode === 229) return
      if (!(target instanceof HTMLInputElement) || !target.form || target.form !== root.current || target.matches(OWN_ACTION)) return
      const first = [...target.form.elements].find((control) => ['submit', 'image'].includes((control as HTMLButtonElement).type))
      if (first === primary.current) return
      event.preventDefault()
      primary.current?.click()
    }
    // The document gets the key after the fields and the app: each of them can use it. The document does not know the field of
    // a form in a shadow root, thus the listener is then on that root.
    const tree = treeOf(root.current)
    tree.addEventListener('keydown', press)
    return () => tree.removeEventListener('keydown', press)
  }, [root, primary])
}
