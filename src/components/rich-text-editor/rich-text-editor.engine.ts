// The editor with no React: Lexical, the eight formats, the history, and the Markdown. The field and the full-screen editor
// each have one engine. Only the files of this folder import Lexical.
import { createEmptyHistoryState, registerHistory } from '@lexical/history'
import { registerList } from '@lexical/list'
import { registerRichText } from '@lexical/rich-text'
import {
  $addUpdateTag,
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $setSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  CLEAR_HISTORY_COMMAND,
  COMMAND_PRIORITY_HIGH,
  createEditor,
  FORMAT_ELEMENT_COMMAND,
  FORMAT_TEXT_COMMAND,
  HISTORIC_TAG,
  KEY_DOWN_COMMAND,
  KEY_ESCAPE_COMMAND,
  type LexicalEditor,
  mergeRegister,
  PASTE_TAG,
  REDO_COMMAND,
  SET_TEXT_FORMAT_COMMAND,
  SKIP_SELECTION_FOCUS_TAG,
  UNDO_COMMAND,
} from 'lexical'
import { parseProse, proseLength, writeProse } from '../prose'
import { proseParts } from '../prose/prose.variants'
import { $formats, $toggleFormat, type FormatState, NO_FORMATS } from './rich-text-editor.formats'
import { formatOfKey } from './rich-text-editor.keys'
import { $blockNodes, $readBlocks, FORMAT_OF, NODES } from './rich-text-editor.nodes'
import { registerPaste } from './rich-text-editor.paste'
import { registerRules } from './rich-text-editor.rules'
import { BLOCKS, MARKS, type RichTextEditorFormat } from './rich-text-editor.types'
import { registerTyping } from './rich-text-editor.typing'

/** rich-text-editor/history: the number of changes that undo keeps. */
const STEPS = 50
/** Letters that the user types with less time between them (in ms) are one change. */
const STEP_TIME = 1000
/** The tag of a text that comes from the app. */
const LOAD = 'rich-text-load'

/** What the toolbar and the footer show. */
export interface EditorView extends FormatState {
  canUndo: boolean
  canRedo: boolean
  /** The user was in the text: it has a selection. */
  active: boolean
  /** The text is one empty paragraph: the placeholder shows. */
  blank: boolean
  count: number
}

/** A change of a format, for assistive technology. The number makes two equal changes different. */
export interface FormatChange {
  id: number
  format: RichTextEditorFormat
  on: boolean
}

export interface Store<T> {
  get: () => T
  subscribe: (listener: () => void) => () => void
}

function createStore<T extends object>(first: T): Store<T> & { set: (next: Partial<T>) => void } {
  let value = first
  const listeners = new Set<() => void>()
  const same = (a: unknown, b: unknown): boolean => a === b || (Array.isArray(a) && Array.isArray(b) && a.join() === b.join())
  return {
    get: () => value,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    set: (next) => {
      // A part that did not change keeps its identity. Thus only the parts of the screen that show it render again.
      const changed = Object.fromEntries(Object.entries(next).filter(([key, part]) => !same(value[key as keyof T], part)))
      if (Object.keys(changed).length === 0) return
      value = { ...value, ...changed }
      for (const listener of listeners) listener()
    },
  }
}

export interface EngineOptions {
  /** The text of the app, as Markdown. */
  text: string
  /** Called at each change by the user. */
  onChange: (text: string, count: number) => void
  /** Called at Escape in the text. */
  onEscape: () => void
}

export interface Engine {
  editor: LexicalEditor
  view: Store<EditorView>
  changes: Store<{ last: FormatChange | null }>
  /** Shows a text of the app, if it is a new one, and counts it. It is not a change by the user, and it removes the history. */
  show: (text: string) => void
  /** Removes the history. */
  forget: () => void
  /** Sets or removes a format, and moves the focus to the text. The result is null if the format is not available. */
  toggle: (format: RichTextEditorFormat) => boolean | null
  undo: () => void
  redo: () => void
  /** Moves the focus to the text, at once. The caret stays, or it goes to the end of a text that has none. */
  focus: () => void
  /** Connects the engine to its element. The result removes the connection. */
  connect: (element: HTMLElement) => () => void
}

const lengthOf = (text: string) => proseLength(parseProse(text))

export function createEngine(options: { current: EngineOptions }): Engine {
  const editor = createEditor({
    namespace: 'monorithm-rich-text',
    nodes: NODES,
    // The look comes from the classes of prose. Most formats have an element of their own.
    theme: { code: proseParts.codeBlock, list: { nested: { listitem: proseParts.nested } }, text: { bold: proseParts.bold, italic: proseParts.italic, strikethrough: proseParts.strike } },
    // An error in a change does not stop the app: Lexical goes back to the text before the change.
    onError: (error) => reportError(error),
  })
  const history = createEmptyHistoryState()
  // The count is correct before Lexical has the text, thus an error that is there from the start is not a new one.
  const view = createStore<EditorView>({ ...NO_FORMATS, canUndo: false, canRedo: false, active: false, blank: options.current.text === '', count: lengthOf(options.current.text) })
  const changes = createStore<{ last: FormatChange | null }>({ last: null })
  // The Markdown of the text on the screen: as the app gave it, and as the editor writes it.
  let text: string | undefined
  let written = ''
  // The texts that the app got and did not give back yet.
  let sent: string[] = []
  // True in a change by a button or a shortcut: these changes tell their result themselves.
  let told = false

  const tell = (format: RichTextEditorFormat, on: boolean) => changes.set({ last: { id: (changes.get().last?.id ?? 0) + 1, format, on } })

  /** In a change of Lexical only. */
  const $run = (format: RichTextEditorFormat): boolean | null => {
    const result = $toggleFormat(format)
    if (result === null) return null
    told = true
    tell(format, result)
    return result
  }

  const forget = () => void editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined)

  const load = (next: string) => {
    const blocks = parseProse(next)
    text = next
    written = writeProse(blocks)
    editor.update(
      () => {
        const root = $getRoot().clear()
        root.append(...$blockNodes(blocks))
        // The rules add an empty paragraph to an empty text.
        if (editor.getRootElement()?.contains(document.activeElement)) root.selectEnd()
        else $setSelection(null)
      },
      { discrete: true, tag: LOAD },
    )
    forget()
  }

  const focus = () => {
    // Lexical sets the caret in a microtask. A phone opens its keyboard only for a focus in the tap itself. The caret comes
    // first: a browser puts it at the start of a text that gets the focus with no caret.
    editor.focus()
    editor.update(() => undefined, { discrete: true })
    editor.getRootElement()?.focus({ preventScroll: true })
  }

  const register = () =>
    mergeRegister(
      registerRules(editor),
      registerRichText(editor),
      registerList(editor),
      registerHistory(editor, history, STEP_TIME, Date.now, undefined, STEPS),
      registerTyping(editor),
      registerPaste(editor),
      editor.registerCommand(CAN_UNDO_COMMAND, (canUndo) => (view.set({ canUndo }), false), COMMAND_PRIORITY_HIGH),
      editor.registerCommand(CAN_REDO_COMMAND, (canRedo) => (view.set({ canRedo }), false), COMMAND_PRIORITY_HIGH),
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (event) => {
          const format = formatOfKey(event)
          if (!format) return false
          event.preventDefault()
          $run(format)
          return true
        },
        COMMAND_PRIORITY_HIGH,
      ),
      // The edit menu of the system also has formats. Only the formats of the editor apply.
      editor.registerCommand(
        FORMAT_TEXT_COMMAND,
        (type) => {
          const mark = MARKS.find((name) => FORMAT_OF[name] === type)
          if (mark) $run(mark)
          return true
        },
        COMMAND_PRIORITY_HIGH,
      ),
      editor.registerCommand(SET_TEXT_FORMAT_COMMAND, () => true, COMMAND_PRIORITY_HIGH),
      editor.registerCommand(FORMAT_ELEMENT_COMMAND, () => true, COMMAND_PRIORITY_HIGH),
      editor.registerCommand(
        KEY_ESCAPE_COMMAND,
        (event) => {
          // An overlay around the editor does not close (rich-text-editor/escape).
          event.preventDefault()
          event.stopPropagation()
          // A change that is not on the page yet does not take the focus back to the text.
          $addUpdateTag(SKIP_SELECTION_FOCUS_TAG)
          options.current.onEscape()
          return true
        },
        COMMAND_PRIORITY_HIGH,
      ),
      editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves, tags }) => {
        const before = view.get()
        const changed = dirtyElements.size > 0 || dirtyLeaves.size > 0
        const state = editorState.read(() => {
          const first = $getRoot().getFirstChild()
          return {
            active: $getSelection() !== null,
            formats: $formats(),
            blank: $getRoot().getChildrenSize() <= 1 && $isParagraphNode(first) && first.isEmpty(),
            blocks: changed ? $readBlocks() : null,
          }
        })
        const count = state.blocks ? proseLength(state.blocks) : before.count
        view.set({ ...state.formats, active: state.active, blank: state.blank, count })
        // rich-text-editor/announce: a typed mark, or a key that goes out of a list, also changes the format of the block.
        if (changed && !told && ![LOAD, HISTORIC_TAG, PASTE_TAG].some((tag) => tags.has(tag))) {
          const format = BLOCKS.find((name) => state.formats.on.includes(name) && !before.on.includes(name)) ?? BLOCKS.find((name) => before.on.includes(name) && !state.formats.on.includes(name))
          if (format && document.activeElement === editor.getRootElement()) tell(format, state.formats.on.includes(format))
        }
        told = false
        if (!state.blocks || tags.has(LOAD)) return
        const next = writeProse(state.blocks)
        // A change of the selection or of the nodes, with the same text.
        if (next === written) return
        text = written = next
        sent = [...sent, next].slice(-STEPS)
        options.current.onChange(next, count)
      }),
    )

  return {
    editor,
    view,
    changes,
    show: (next) => {
      // On a phone, the field has no text box, and its count is the count of the text of the app.
      if (!editor.getRootElement()) view.set({ count: lengthOf(next) })
      // An app can give a text back late, for example after it is saved. The user has typed more by then: the text stays.
      const echo = sent.lastIndexOf(next)
      if (echo >= 0) sent = sent.slice(echo + 1)
      else if (next !== text && editor.getRootElement()) load(next)
    },
    forget,
    toggle: (format) => {
      let result: boolean | null = null
      editor.update(() => void (result = $run(format)), { discrete: true })
      // rich-text-editor/toolbar-keys: the focus goes back to the text at once. If not, a format with no selection goes away.
      focus()
      return result
    },
    undo: () => {
      editor.dispatchCommand(UNDO_COMMAND, undefined)
      focus()
    },
    redo: () => {
      editor.dispatchCommand(REDO_COMMAND, undefined)
      focus()
    },
    focus,
    connect: (element) => {
      const remove = register()
      editor.setRootElement(element)
      // An element that comes back (the window changed its width) gets the same text and history.
      if (text !== options.current.text) load(options.current.text)
      return () => {
        editor.setRootElement(null)
        remove()
      }
    },
  }
}
