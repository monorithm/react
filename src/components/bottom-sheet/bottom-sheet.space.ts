// bottom-sheet/side-sheet: an open side sheet is next to the content, not on top of it. The root element has the width of the
// sheet as --bottom-sheet-side. The App shell and the toasts leave this space free at the end side of the window. A page with no
// App shell uses the same property, for example with the class pe-[var(--bottom-sheet-side,0px)].
import { useLayoutEffect } from 'react'

/** The number of open side sheets on the page. */
let sheets = 0

/** Keeps the space of a side sheet free while `active` is true. */
export function useSideSpace(active: boolean): void {
  useLayoutEffect(() => {
    if (!active) return
    const { style } = document.documentElement
    sheets += 1
    style.setProperty('--bottom-sheet-side', 'var(--mono-size-sheet-side-width)')
    return () => {
      sheets -= 1
      if (sheets === 0) style.removeProperty('--bottom-sheet-side')
    }
  }, [active])
}
