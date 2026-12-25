// The focus of a List row that goes out of its list (contract: ir/contracts/list-row.json), for example when the app updates
// an open list. The browser moves the focus to the body then, and the user of a keyboard starts again at the top of the page.
import { type MouseEvent, type RefObject, useCallback, useLayoutEffect, useRef } from 'react'
import { focusBox } from '@monorithm/react/hooks/use-focus-after'

/** The edge of an overlay. At its close, an overlay gives the focus back by itself. */
const OVERLAY = 'dialog, [role="dialog"], [role="alertdialog"]'

/**
 * list-row/focus-stays: after a key, the next row gets the focus, or the previous row. After a press with a pointer, the list
 * gets it, because Space, which scrolls the page, would press a row. When the list goes away too, the part of the page around
 * the list gets the focus.
 *
 * Call the result at each press. A row that got the focus from a key keeps its focus ring, also when the user then presses it
 * with a pointer.
 */
export function useRowFocus(row: RefObject<HTMLElement | null>): (press: MouseEvent) => void {
  const pointer = useRef(false)
  useLayoutEffect(
    () => () => {
      const element = row.current
      const item = element?.closest('li')
      const page = element?.ownerDocument
      if (!page || !item?.parentElement || !element.contains(page.activeElement)) return
      const list = item.parentElement
      const items = [...list.children]
      const place = items.indexOf(item)
      const near = [...items.slice(place + 1), ...items.slice(0, place).reverse()]
      const byKey = !pointer.current && element.matches(':focus-visible')
      const around: HTMLElement[] = []
      for (let box: HTMLElement | null = list; box && box !== page.body; box = box.matches(OVERLAY) ? null : box.parentElement) around.push(box)
      // After the change of the document: the list then has its new rows. The app can move the focus first.
      queueMicrotask(() => {
        const { activeElement, body } = page
        if (element.isConnected || (activeElement && activeElement !== body)) return
        const other = byKey && list.isConnected ? (near.find((one) => one.isConnected) ?? list.firstElementChild) : null
        const next = other?.querySelector<HTMLElement>('[data-mono="list-row"]')
        if (next) next.focus()
        else around.some((box) => box.isConnected && focusBox(box))
      })
    },
    [row],
  )
  return useCallback((press) => {
    // The click of a key has no number of presses.
    pointer.current = press.detail > 0
  }, [])
}
