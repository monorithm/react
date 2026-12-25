// The keys and the typed marks (rich-text-editor/typing, rich-text-editor/list-levels, rich-text-editor/code-block).
import { $isCodeNode, type CodeNode } from '@lexical/code'
import { $isListItemNode, $isListNode, type ListItemNode } from '@lexical/list'
import { BOLD_ITALIC_STAR, BOLD_ITALIC_UNDERSCORE, BOLD_STAR, BOLD_UNDERSCORE, CODE, INLINE_CODE, ITALIC_STAR, ITALIC_UNDERSCORE, ORDERED_LIST, QUOTE, registerMarkdownShortcuts, STRIKETHROUGH, UNORDERED_LIST } from '@lexical/markdown'
import { $addUpdateTag, $createParagraphNode, $getNodeByKey, $getSelection, $isLineBreakNode, $isRangeSelection, $isTextNode, COMMAND_PRIORITY_HIGH, HISTORIC_TAG, HISTORY_PUSH_TAG, INSERT_PARAGRAPH_COMMAND, KEY_TAB_COMMAND, type LexicalEditor, mergeRegister } from 'lexical'
import { $selectedItems } from './rich-text-editor.formats'

/** A typed number of three digits or more, for example a year, starts no list. */
const NUMBERS = { ...ORDERED_LIST, regExp: /^(\s*)(\d{1,2})\.\s/ }
/** The marks of the eight formats only. */
const TYPED = [QUOTE, CODE, UNORDERED_LIST, NUMBERS, INLINE_CODE, BOLD_ITALIC_STAR, BOLD_ITALIC_UNDERSCORE, BOLD_STAR, BOLD_UNDERSCORE, STRIKETHROUGH, ITALIC_STAR, ITALIC_UNDERSCORE]
/** The mark of a list at the start of an item, with its space. */
const LIST_MARK = /^(?:[-*+]|(\d{1,2})\.) $/

/** An item can go to the second level if it has an item before it. */
const $canGoDown = (item: ListItemNode): boolean => item.getIndent() === 0 && item.getPreviousSibling() !== null

/** rich-text-editor/list-levels: Tab and Shift with Tab. In a list, the Tab key never moves the focus. */
function $moveItems(event: KeyboardEvent): boolean {
  const items = $selectedItems()
  if (items.length === 0) return false
  event.preventDefault()
  for (const item of items) {
    if (event.shiftKey) item.setIndent(0)
    else if ($canGoDown(item)) item.setIndent(1)
  }
  return true
}

/** Two empty lines at the end of a code. A line that has only spaces is empty. */
const EMPTY_LINES = /\n[ \t]*\n[ \t]*$/

/** Goes out of a code block, to a new paragraph below it. The two empty lines go away. */
function $leaveCode(code: CodeNode): void {
  const paragraph = $createParagraphNode()
  code.insertAfter(paragraph)
  for (let breaks = 0; breaks < 2; ) {
    const last = code.getLastChild()
    if ($isLineBreakNode(last)) breaks += 1
    last?.remove()
  }
  if (code.isEmpty()) code.remove()
  paragraph.select()
}

/** Enter in a code block: a new line with the spaces of the line before it, or the way out after two empty lines. */
function $enterInCode(): boolean {
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) return false
  const { anchor } = selection
  const node = anchor.getNode()
  const code = $isCodeNode(node) ? node : node.getParent()
  if (!$isCodeNode(code)) return false
  const isAtEnd = $isTextNode(node) ? node.is(code.getLastChild()) && anchor.offset === node.getTextContentSize() : anchor.offset === code.getChildrenSize()
  if (selection.isCollapsed() && isAtEnd && EMPTY_LINES.test(code.getTextContent())) {
    $leaveCode(code)
    return true
  }
  let line = $isTextNode(node) ? node.getTextContent().slice(0, anchor.offset) : ''
  for (let before = node.getPreviousSibling(); node !== code && $isTextNode(before); before = before.getPreviousSibling()) line = before.getTextContent() + line
  selection.insertLineBreak()
  const indent = /^[ \t]*/.exec(line)?.[0]
  if (indent) selection.insertText(indent)
  return true
}

/** The marks of a list at the start of an item move the item to the second level. A touch device has no Tab key. */
function registerItemMarks(editor: LexicalEditor): () => void {
  return editor.registerUpdateListener(({ editorState, prevEditorState, dirtyLeaves, tags }) => {
    if (dirtyLeaves.size === 0 || tags.has(HISTORIC_TAG) || editor.isComposing()) return
    const point = (state: typeof editorState) =>
      state.read(() => {
        const selection = $getSelection()
        return $isRangeSelection(selection) && selection.isCollapsed() ? { key: selection.anchor.key, offset: selection.anchor.offset } : null
      })
    const now = point(editorState)
    const then = point(prevEditorState)
    // The space was typed at this time: the caret moved by one character.
    if (!now || !then || now.key !== then.key || now.offset !== then.offset + 1 || !dirtyLeaves.has(now.key)) return
    const mark = editorState.read(() => {
      const text = $getNodeByKey(now.key)
      const item = text?.getParent()
      const found = $isTextNode(text) && LIST_MARK.exec(text.getTextContent().slice(0, now.offset))
      return found && !text.getPreviousSibling() && $isListItemNode(item) && $canGoDown(item) ? found : null
    })
    if (!mark) return
    editor.update(() => {
      const text = $getNodeByKey(now.key)
      const item = text?.getParent()
      if (!$isTextNode(text) || !$isListItemNode(item)) return
      $addUpdateTag(HISTORY_PUSH_TAG)
      text.spliceText(0, now.offset, '', true)
      item.setIndent(1)
      const list = item.getParent()
      if ($isListNode(list) && list.getChildrenSize() === 1) list.setListType(mark[1] === undefined ? 'bullet' : 'number')
    })
  })
}

export function registerTyping(editor: LexicalEditor): () => void {
  return mergeRegister(
    registerMarkdownShortcuts(editor, TYPED),
    registerItemMarks(editor),
    editor.registerCommand(KEY_TAB_COMMAND, $moveItems, COMMAND_PRIORITY_HIGH),
    editor.registerCommand(INSERT_PARAGRAPH_COMMAND, $enterInCode, COMMAND_PRIORITY_HIGH),
  )
}
