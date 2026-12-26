// The copy of a box with numbers. The page shows the true minus sign, and a copy has the hyphen: a spreadsheet and most
// programs read only the hyphen as the sign of a number.
import { type RefObject, useEffect } from 'react'
import { TRUE_MINUS } from '@monorithm/react/lib/true-minus'

/** The boxes of each page. A portal can put a box in the page of a frame or of a second window. */
const pages = new Map<Document, Set<Element>>()

/** Changes one character. The selection keeps its start and its end, because the new character comes before the old one goes. */
function put(node: Text, at: number, character: string): void {
  node.insertData(at, character)
  node.deleteData(at + 1, 1)
}

/**
 * The browser itself makes the copy, with the cells and the look of the texts. It does this directly after the event. Thus the
 * texts have the hyphen only until the next frame, and the screen never shows it.
 */
function copy({ currentTarget }: Event): void {
  const page = currentTarget as Document
  const selection = page.getSelection()
  const signs: [node: Text, at: number][] = []
  for (const box of pages.get(page) ?? []) {
    if (!selection?.containsNode(box, true)) continue
    const texts = page.createTreeWalker(box, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) {
      const node = texts.currentNode as Text
      // An editor in a cell, also a disabled one, reads a change of its text as an edit. The box itself can be in an editor.
      for (const { index } of node.data.matchAll(TRUE_MINUS)) if (selection.containsNode(node, true) && !box.contains((node.parentElement as Element).closest('[contenteditable]'))) signs.push([node, index])
    }
  }
  if (signs.length === 0) return
  for (const [node, at] of signs) put(node, at, '-')
  // The frame is that of the page with the boxes: a minimized window has no frames, and its second window can show the boxes.
  // React can write a new text before the frame. That text has its own signs.
  page.defaultView?.requestAnimationFrame(() => {
    for (const [node, at] of signs) if (node.data[at] === '-') put(node, at, '\u2212')
  })
}

/**
 * Gives a copy the hyphen for the true minus sign of each number in the box. The browser sends the event to the start of the
 * selection, which can be before the box. Thus one listener of the page serves all its boxes.
 */
export function usePlainCopy(box: RefObject<Element | null>): void {
  useEffect(() => {
    const element = box.current
    if (!element) return undefined
    const page = element.ownerDocument
    const boxes = pages.get(page) ?? new Set()
    if (boxes.size === 0) page.addEventListener('copy', copy, true)
    pages.set(page, boxes.add(element))
    return () => {
      boxes.delete(element)
      if (boxes.size > 0) return
      page.removeEventListener('copy', copy, true)
      pages.delete(page)
    }
  }, [box])
}
