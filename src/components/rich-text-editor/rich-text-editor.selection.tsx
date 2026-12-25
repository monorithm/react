// The menu at the selection (rich-text-editor/selection-menu): the four text formats for a mouse or a trackpad. The toolbar
// has the same formats for the keyboard. Thus the menu is not in the sequence of the Tab key, and the text keeps the focus.
import { PreviewCard } from '@base-ui/react/preview-card'
import { $getSelection, $isRangeSelection } from 'lexical'
import { type RefObject, useEffect, useState } from 'react'
import { useMediaQuery } from '@monorithm/react/hooks/use-media-query'
import { type OverlayLayer, overlayLayer } from '@monorithm/react/lib/overlay-layer'
import { tokens } from '@monorithm/react/tokens/values'
import type { Engine } from './rich-text-editor.engine'
import { $formats } from './rich-text-editor.formats'
import { axesOf, type EditorAxes, useStore } from './rich-text-editor.hooks'
import type { RichTextEditorMessages } from './rich-text-editor.messages'
import { FORMAT_ICONS, FormatTooltip, keepFocus, usePressFormat } from './rich-text-editor.toolbar'
import { MARKS } from './rich-text-editor.types'
import { formatButton, selectionMenu } from './rich-text-editor.variants'

/** The time between the last change of the selection and the menu. */
const WAIT = tokens['duration.fast'].value.value

interface Place extends EditorAxes {
  layer: OverlayLayer
  offset: number
  /** The rectangle of the selected text in the window. */
  getBoundingClientRect: () => DOMRect
}

/** The selection as a text, or nothing if the menu has no use: no selected text, or only the text of a code block. */
function $selectionKey(): string {
  const selection = $getSelection()
  if (!$isRangeSelection(selection) || selection.isCollapsed() || !selection.getTextContent().trim()) return ''
  if (MARKS.every((mark) => $formats().blocked.includes(mark))) return ''
  return [selection.anchor, selection.focus].map(({ key, offset }) => `${key}:${offset}`).join()
}

/** The place of the selected text: only the part of it that is in view in the text box. */
function placeOf(root: HTMLElement): Place | null {
  const selection = root.ownerDocument.getSelection()
  if (!selection || selection.rangeCount === 0 || !root.contains(selection.anchorNode)) return null
  const text = selection.getRangeAt(0).getBoundingClientRect()
  const area = root.getBoundingClientRect()
  const top = Math.max(text.top, area.top)
  const bottom = Math.min(text.bottom, area.bottom)
  if (bottom <= top) return null
  const rect = new DOMRect(text.left, top, text.width, bottom - top)
  const offset = Number.parseFloat(getComputedStyle(root).getPropertyValue('--mono-rich-text-editor-selection-menu-offset'))
  return { ...axesOf(root), layer: overlayLayer(root), offset: Number.isFinite(offset) ? offset : 0, getBoundingClientRect: () => rect }
}

/** Opens and closes the menu. The result of the function in `close` is true when it closed an open menu. */
function useSelectionPlace(engine: Engine, enabled: boolean, close: RefObject<(() => boolean) | null>): { open: boolean; place: Place | null } {
  const [state, setState] = useState<{ open: boolean; place: Place | null }>({ open: false, place: null })
  useEffect(() => {
    const root = engine.editor.getRootElement()
    if (!enabled || !root) return
    const page = root.ownerDocument
    // There is a timer only while the menu waits.
    let timer: ReturnType<typeof setTimeout> | undefined
    let last = ''
    let isOpen = false
    let isPressed = false
    // rich-text-editor/selection-menu-touch: the edit menu of the system shows for a selection by touch.
    let byTouch = false
    const hide = (): boolean => {
      clearTimeout(timer)
      timer = undefined
      const was = isOpen
      isOpen = false
      // The place stays for the fade out.
      if (was) setState((now) => ({ ...now, open: false }))
      return was
    }
    const show = () => {
      timer = undefined
      const place = isPressed || byTouch || !root.contains(page.activeElement) ? null : placeOf(root)
      if (!place) return void hide()
      isOpen = true
      setState({ open: true, place })
    }
    const wait = () => {
      clearTimeout(timer)
      timer = setTimeout(show, WAIT)
    }
    const removeListener = engine.editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves }) => {
      const key = editorState.read($selectionKey)
      const changed = dirtyElements.size > 0 || dirtyLeaves.size > 0
      if (key === last && !(changed && isOpen)) return
      last = key
      // A format changes the nodes of the selected text: the menu stays at the same text.
      if (key && changed && isOpen) return show()
      hide()
      if (key) wait()
    })
    const onDown = (event: PointerEvent) => {
      isPressed = true
      byTouch = event.pointerType === 'touch'
    }
    const onUp = () => {
      if (!isPressed) return
      isPressed = false
      if (last && !isOpen) wait()
    }
    const onKey = () => {
      byTouch = false
    }
    // A scroll while the menu waits comes from the selection itself: the text goes into view. A scroll after the menu
    // closed does not open it again.
    const onScroll = () => (isOpen ? hide() : timer !== undefined ? wait() : undefined)
    const onBlur = () => {
      hide()
      last = ''
    }
    root.addEventListener('pointerdown', onDown)
    root.addEventListener('keydown', onKey)
    root.addEventListener('blur', onBlur)
    page.addEventListener('pointerup', onUp, true)
    page.addEventListener('pointercancel', onUp, true)
    page.addEventListener('scroll', onScroll, true)
    close.current = hide
    return () => {
      clearTimeout(timer)
      removeListener()
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('keydown', onKey)
      root.removeEventListener('blur', onBlur)
      page.removeEventListener('pointerup', onUp, true)
      page.removeEventListener('pointercancel', onUp, true)
      page.removeEventListener('scroll', onScroll, true)
      close.current = null
    }
  }, [engine, enabled, close])
  return state
}

export interface SelectionMenuProps {
  engine: Engine
  messages: RichTextEditorMessages
  close: RefObject<(() => boolean) | null>
}

export function SelectionMenu({ engine, messages, close }: SelectionMenuProps) {
  const enabled = useMediaQuery('(pointer: fine)')
  const { open, place } = useSelectionPlace(engine, enabled, close)
  const press = usePressFormat(engine)
  const on = useStore(engine.view, (view) => view.on)
  const blocked = useStore(engine.view, (view) => view.blocked)
  return (
    // The root is always there. If it mounts together with the first menu, that menu has no fade in.
    <PreviewCard.Root open={open}>
      {place ? (
        <PreviewCard.Portal>
          <PreviewCard.Positioner
            data-mono="rich-text-editor"
            data-theme={place.theme}
            data-density={place.density}
            data-motion={place.motion}
            lang={place.lang}
            dir={place.dir}
            anchor={place}
            side="top"
            align="center"
            sideOffset={place.offset}
            className={`${place.layer} outline-none`}
          >
            <PreviewCard.Popup role="toolbar" data-part="selection-menu" aria-label={messages.selectionMenu} onMouseDown={keepFocus} className={selectionMenu}>
              {MARKS.map((name) => (
                <FormatTooltip key={name} name={name} label={messages.formats[name]}>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-part="button"
                    data-format={name}
                    data-disabled={blocked.includes(name) ? '' : undefined}
                    aria-label={messages.formats[name]}
                    aria-pressed={on.includes(name)}
                    aria-disabled={blocked.includes(name) || undefined}
                    onClick={() => press(name)}
                    className={formatButton}
                  >
                    {FORMAT_ICONS[name]}
                  </button>
                </FormatTooltip>
              ))}
            </PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      ) : null}
    </PreviewCard.Root>
  )
}
