// The line with the caret stays in view when the on-screen keyboard opens (rich-text-editor/caret). Lexical scrolls to the
// caret only when it moves the caret itself, for example after a new line, and it does not know the toolbar.
import { $getSelection, $isRangeSelection } from 'lexical'
import { type RefObject, useLayoutEffect, useRef } from 'react'
import type { Engine } from './rich-text-editor.engine'

/** A part of the window, from its top edge to its bottom edge. */
interface Part {
  top: number
  bottom: number
}

/** The line of the caret. */
function lineOf(root: HTMLElement): Part | null {
  const { focusNode: node, focusOffset: offset } = root.ownerDocument.getSelection() ?? {}
  if (!node || offset === undefined || !root.contains(node)) return null
  const range = root.ownerDocument.createRange()
  range.setStart(node, offset)
  // Where a line wraps, the caret can have two places: the end of the line, and the start of the next one.
  let places = [...range.getClientRects()]
  if (places.length === 0) {
    // An empty line has no text: the element at the caret gives the place, for example the line break of a code block.
    const [next, last] = [node.childNodes[offset], node.lastChild]
    const lines = [...elementOf(next ?? last ?? node).getClientRects()]
    places = next ? lines.slice(0, 1) : lines.slice(-1)
  }
  return places.length > 0 ? { top: Math.min(...places.map((place) => place.top)), bottom: Math.max(...places.map((place) => place.bottom)) } : null
}
const elementOf = (node: Node): Element => (node instanceof Element ? node : node.parentElement!)

/** The part of the window that the user sees: above the keyboard, and above the toolbar when it is there. */
function seenPart(toolbar: Element | null | undefined): Part {
  const view = window.visualViewport
  const top = view?.offsetTop ?? 0
  const bottom = top + (view?.height ?? window.innerHeight)
  return { top, bottom: Math.min(bottom, toolbar?.getBoundingClientRect().top ?? bottom) }
}

/** The part of a box, or of the page, that has no fixed bar of the app: the app tells it with a scroll padding. */
function areaOf(box: Element, { top, bottom }: Part): Part {
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(box)
  return { top: top + (Number.parseFloat(scrollPaddingTop) || 0), bottom: bottom - (Number.parseFloat(scrollPaddingBottom) || 0) }
}

/** Scrolls the boxes around the caret, and then the page, until the line of the caret is in the part that the user sees. */
export function showCaret(root: HTMLElement, toolbar?: Element | null): void {
  const { activeElement, scrollingElement: page } = root.ownerDocument
  const line = activeElement === root ? lineOf(root) : null
  if (!line) return
  const seen = seenPart(toolbar)
  const show = (box: Element, { top, bottom }: Part) => {
    const by = line.bottom > bottom ? Math.ceil(line.bottom - bottom) : Math.floor(Math.min(line.top - top, 0))
    if (by === 0) return
    const before = box.scrollTop
    box.scrollTo({ top: before + by, behavior: 'instant' })
    line.top -= box.scrollTop - before
    line.bottom -= box.scrollTop - before
  }
  const cut = (area: Part): Part => ({ top: Math.max(area.top, seen.top), bottom: Math.min(area.bottom, seen.bottom) })
  // First the text in its box, then the boxes around it. Thus the user sees as much of the text as possible.
  show(root, root.getBoundingClientRect())
  for (let box = root.parentElement; box; box = box.parentElement) {
    const { overflowY, position } = getComputedStyle(box)
    if (box === page) show(box, cut(areaOf(box, seen)))
    else if (/auto|scroll/.test(overflowY)) show(box, cut(areaOf(box, box.getBoundingClientRect())))
    // The page behind a fixed surface, for example a dialog, does not move it.
    if (position === 'fixed') break
  }
  // Nothing else can scroll: the text moves in the part of its box that the user sees.
  show(root, cut(root.getBoundingClientRect()))
}

/** A tap sets its caret after the focus. Thus the caret has its place in the next frame. */
function showSoon(engine: Engine, toolbar?: RefObject<Element | null>): () => void {
  const frame = requestAnimationFrame(() => {
    const root = engine.editor.getRootElement()
    if (root) showCaret(root, toolbar?.current)
  })
  return () => cancelAnimationFrame(frame)
}

/**
 * Shows the caret each time the space for the text becomes smaller. When the space stays the same, a scroll by the user stays.
 * A toolbar that is above the keyboard covers a part of the page. The browser knows only the keyboard, thus each change of the
 * text or of the caret also shows the caret.
 */
export function useCaretInView(engine: Engine, space: number, toolbar?: RefObject<Element | null>): void {
  const last = useRef(space)
  useLayoutEffect(() => {
    const smaller = space < last.current
    last.current = space
    return smaller ? showSoon(engine, toolbar) : undefined
  }, [engine, space, toolbar])
  useLayoutEffect(() => {
    if (!toolbar) return
    let stop: (() => void) | undefined
    const remove = engine.editor.registerUpdateListener(({ editorState, prevEditorState, dirtyElements, dirtyLeaves }) => {
      const selection = editorState.read($getSelection)
      const moved = dirtyElements.size + dirtyLeaves.size > 0 || !selection?.is(prevEditorState.read($getSelection))
      if (!$isRangeSelection(selection) || !selection.isCollapsed() || !moved) return
      stop?.()
      stop = showSoon(engine, toolbar)
    })
    return () => {
      stop?.()
      remove()
    }
  }, [engine, toolbar])
}
