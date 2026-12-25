// The full-screen editor of a phone (rich-text-editor/screen). Base UI Dialog gives the modal: the focus trap, the scroll lock
// of the page, and the focus return. The text is a draft: the field keeps its text until Done (rich-text-editor/draft).
import { Dialog } from '@base-ui/react/dialog'
import { type RefObject, useId, useLayoutEffect, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { describedBy } from '@monorithm/react/lib/cx'
import { useBackEntry } from '../bottom-sheet/bottom-sheet.history'
import { cleanProse } from '../prose'
import { type EditorAxes, useEngine, useKeyboardHeight, useViewStyle } from './rich-text-editor.hooks'
import type { RichTextEditorMessages } from './rich-text-editor.messages'
import { SelectionMenu } from './rich-text-editor.selection'
import { Announcer, EditorFooter, EditorText } from './rich-text-editor.text'
import { EditorToolbar, focusToolbar } from './rich-text-editor.toolbar'
import { cancel, done, header, screen, scroller, title } from './rich-text-editor.variants'

interface ScreenProps {
  /** The text of the field at the open. */
  text: string
  label: string
  messages: RichTextEditorMessages
  axes: EditorAxes
  limit?: number
  locale?: Intl.LocalesArgument
  placeholder?: string
  required?: boolean
  /** Closes the editor. With a text, the field takes it. */
  onClose: (text?: string, count?: number) => void
  /** Gets the function that moves the focus to the end of the text. */
  focusRef: RefObject<(() => void) | null>
  /** The element of the field that gets the focus after the close. */
  finalFocus: () => HTMLElement | null
}

export interface EditorScreenProps extends ScreenProps {
  open: boolean
}

export function EditorScreen({ open, ...props }: EditorScreenProps) {
  const emit = useMoment('rich-text-editor')
  // True while the draft has a change.
  const changed = useRef(false)
  const close: ScreenProps['onClose'] = (...draft) => {
    emit('close')
    props.onClose(...draft)
  }
  /** Escape and Back: a draft with a change stays. */
  const leave = (): boolean => {
    if (!changed.current) close()
    return !changed.current
  }
  const id = useId()
  // Back uses the entry of the history. When the editor stays, it needs a new one.
  const [entry, setEntry] = useState(0)
  useBackEntry(open, `${id}${entry}`, () => void (leave() || setEntry(entry + 1)))
  return (
    <Dialog.Root open={open} onOpenChange={(next) => void (next || leave())}>
      <Dialog.Portal>
        <Surface {...props} onClose={close} leave={leave} changed={changed} />
      </Dialog.Portal>
    </Dialog.Root>
  )
}

interface SurfaceProps extends ScreenProps {
  leave: () => boolean
  changed: RefObject<boolean>
}

/** It mounts at each open. Thus each open starts with the text of the field and with no history. */
function Surface({ text, label, messages, axes, limit, locale, placeholder, required, onClose, focusRef, finalFocus, leave, changed }: SurfaceProps) {
  const ids = useId()
  const [titleId, textId, countId, leaveId] = [`${ids}title`, `${ids}text`, `${ids}count`, `${ids}leave`]
  const [first] = useState(() => [text, cleanProse(text)])
  const [draft, setDraft] = useState({ text, count: 0 })
  useLayoutEffect(() => {
    changed.current = false
  }, [changed])
  const toolbar = useRef<HTMLDivElement>(null)
  const closeMenu = useRef<(() => boolean) | null>(null)
  const [left, setLeft] = useState(false)
  const engine = useEngine({
    text: draft.text,
    onChange: (next, count) => {
      changed.current = !first.includes(next)
      setDraft({ text: next, count })
    },
    onEscape: () => {
      if (closeMenu.current?.() || leave()) return
      setLeft(true)
      focusToolbar(toolbar.current)
    },
  })
  useLayoutEffect(() => {
    focusRef.current = engine.focus
  }, [engine, focusRef])
  const style = useViewStyle()
  const keyboard = useKeyboardHeight()
  const parts = { engine, messages, limit, locale }
  return (
    <Dialog.Popup
      data-mono="rich-text-editor"
      data-part="screen"
      data-theme={axes.theme}
      // rich-text-editor/density: the sizes for touch, also in a narrow window with a mouse.
      data-density="touch"
      data-motion={axes.motion}
      lang={axes.lang}
      data-keyboard={keyboard > 0 ? '' : undefined}
      dir={axes.dir}
      style={style}
      aria-modal="true"
      aria-labelledby={titleId}
      finalFocus={finalFocus}
      // rich-text-editor/screen-focus: the tap puts the focus in the text. The dialog sets it one frame later: too late for
      // the keyboard of a phone, and also after the user went to a different control.
      initialFocus={() => {
        const box = engine.editor.getRootElement()
        return box !== document.activeElement && box
      }}
      className={screen}
    >
      <div data-part="header" className={header}>
        <button type="button" data-part="cancel" onClick={() => onClose()} className={cancel}>
          {messages.cancel}
        </button>
        <h2 id={titleId} data-part="title" className={title}>
          {label}
        </h2>
        <button type="button" data-part="done" onClick={() => (changed.current ? onClose(draft.text, draft.count) : onClose())} className={done}>
          {messages.done}
        </button>
      </div>
      <div data-part="scroller" className={scroller}>
        <EditorText
          engine={engine}
          place="screen"
          editable
          id={textId}
          placeholder={placeholder}
          tabIndex={left ? -1 : 0}
          onFocus={() => setLeft(false)}
          aria-labelledby={titleId}
          aria-describedby={describedBy(limit !== undefined && countId, leaveId)}
          aria-required={required || undefined}
          aria-invalid={(limit !== undefined && draft.count > limit) || undefined}
        />
        <EditorFooter {...parts} place="screen" id={countId} />
      </div>
      <EditorToolbar ref={toolbar} engine={engine} messages={messages} isScreen textId={textId} />
      <SelectionMenu engine={engine} messages={messages} close={closeMenu} />
      <Announcer {...parts} />
      <span id={leaveId} hidden>
        {messages.leave}
      </span>
    </Dialog.Popup>
  )
}
