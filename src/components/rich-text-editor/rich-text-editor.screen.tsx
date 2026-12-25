// The full-screen editor of a phone (rich-text-editor/screen). Base UI Dialog gives the modal: the focus trap, the scroll lock
// of the page, and the focus return. The text is a draft: the field keeps its text until Done (rich-text-editor/draft).
import { Dialog } from '@base-ui/react/dialog'
import { type CSSProperties, type RefObject, useId, useLayoutEffect, useRef, useState } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { describedBy } from '@monorithm/react/lib/cx'
import { useBackEntry } from '../bottom-sheet/bottom-sheet.history'
import { cleanProse } from '../prose'
import { useCaretInView } from './rich-text-editor.caret'
import { type EditorAxes, useEngine, useKeyboardHeight, useViewPart } from './rich-text-editor.hooks'
import type { RichTextEditorMessages } from './rich-text-editor.messages'
import { SelectionMenu } from './rich-text-editor.selection'
import { Announcer, EditorFooter, EditorText } from './rich-text-editor.text'
import { EditorToolbar, focusToolbar, tabStop } from './rich-text-editor.toolbar'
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
  /** The ids of the help text or the error of the field, and of the descriptions of the app (rich-text-editor/name). */
  'aria-describedby'?: string
  /** The field shows an error. */
  invalid: boolean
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
function Surface({ text, label, messages, axes, limit, locale, placeholder, required, invalid, onClose, focusRef, finalFocus, leave, changed, ...rest }: SurfaceProps) {
  const ids = useId()
  const [titleId, textId, countId, leaveId] = [`${ids}title`, `${ids}text`, `${ids}count`, `${ids}leave`]
  const [first] = useState(() => [text, cleanProse(text)])
  const [draft, setDraft] = useState({ text, count: 0 })
  useLayoutEffect(() => {
    changed.current = false
  }, [changed])
  const start = useRef<HTMLButtonElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const closeMenu = useRef<(() => boolean) | null>(null)
  // rich-text-editor/escape: after Escape, the Tab key goes past the text one time.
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
  const view = useViewPart()
  useCaretInView(engine, view?.height ?? 0)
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
      style={view ? ({ '--rte-view-top': `${view.top}px`, '--rte-view-height': `${view.height}px` } as CSSProperties) : undefined}
      aria-modal="true"
      aria-labelledby={titleId}
      onFocus={(event) => {
        if (!toolbar.current?.contains(event.target)) setLeft(false)
      }}
      // rich-text-editor/screen-focus: at the two ends, Tab goes to the other end at once. The focus guards of Base UI move the
      // focus one frame later, and a second press before that frame goes to the page behind.
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const [first, last] = [start.current, tabStop(toolbar.current)]
        // A press on the title puts the focus on the editor itself: before its first stop.
        const isAtEnd = event.shiftKey ? event.target === first || event.target === event.currentTarget : event.target === last
        if (!isAtEnd) return
        event.preventDefault()
        const other = event.shiftKey ? last : first
        other?.focus()
      }}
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
        {/* With its default setting, Safari goes past a native button with no tabindex. */}
        <button ref={start} type="button" tabIndex={0} data-part="cancel" onClick={() => onClose()} className={cancel}>
          {messages.cancel}
        </button>
        <h2 id={titleId} data-part="title" className={title}>
          {label}
        </h2>
        <button type="button" tabIndex={0} data-part="done" onClick={() => (changed.current ? onClose(draft.text, draft.count) : onClose())} className={done}>
          {messages.done}
        </button>
      </div>
      {/* Firefox makes a box that scrolls a stop of the Tab key. The text in it is the stop. */}
      <div data-part="scroller" tabIndex={-1} className={scroller}>
        <EditorText
          engine={engine}
          place="screen"
          editable
          id={textId}
          placeholder={placeholder}
          tabIndex={left ? -1 : 0}
          aria-labelledby={titleId}
          aria-describedby={describedBy(rest['aria-describedby'], limit !== undefined && countId, leaveId)}
          aria-required={required || undefined}
          aria-invalid={invalid || (limit !== undefined && draft.count > limit) || undefined}
        />
        <EditorFooter {...parts} place="screen" id={countId} />
      </div>
      <EditorToolbar ref={toolbar} engine={engine} messages={messages} isScreen textId={textId} />
      <SelectionMenu engine={engine} messages={messages} close={closeMenu} />
      <Announcer {...parts} />
      <span id={leaveId} hidden>
        {messages.leaveScreen}
      </span>
    </Dialog.Popup>
  )
}
