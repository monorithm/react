// The paste and the drop (rich-text-editor/paste, rich-text-editor/no-image). The editor never uses the reader of HTML of
// Lexical: each text goes through the model of prose.
import { $isCodeNode } from '@lexical/code'
import { $isListNode } from '@lexical/list'
import { $addUpdateTag, $getSelection, $isRangeSelection, COMMAND_PRIORITY_HIGH, CONTROLLED_TEXT_INSERTION_COMMAND, DROP_COMMAND, type LexicalEditor, mergeRegister, PASTE_COMMAND, PASTE_TAG } from 'lexical'
import type { ProseBlock, ProseRun } from '../prose'
import { linesOf } from '../prose/prose.runs'
import { readHtml, readText } from './rich-text-editor.html'
import { $blockNodes, $inlineNodes, $itemOf, listTypeOf } from './rich-text-editor.nodes'

/** In a list, each line of a pasted text becomes an item. */
function $asItems(blocks: readonly ProseBlock[]): readonly ProseBlock[] {
  const selection = $getSelection()
  const list = $isRangeSelection(selection) ? $itemOf(selection.anchor.getNode())?.getParent() : null
  if (!$isListNode(list) || !blocks.every((block) => block.type === 'paragraph')) return blocks
  const items = blocks.flatMap((block) => linesOf('runs' in block ? block.runs : [])).map((runs: ProseRun[]) => ({ runs }))
  return items.length > 1 ? [{ type: listTypeOf(list), items }] : blocks
}

function $insert(data: DataTransfer, onlyText: boolean): void {
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) return
  $addUpdateTag(PASTE_TAG)
  const text = data.getData('text/plain')
  const node = selection.anchor.getNode()
  // rich-text-editor/code-block: a code block takes the text with no formats.
  if ($isCodeNode(node) || $isCodeNode(node.getParent())) return selection.insertRawText(text.replace(/\r\n?/g, '\n'))
  const html = onlyText ? '' : data.getData('text/html')
  const read = html ? readHtml(html) : []
  // A word with no format takes the formats at the caret.
  if (read.length === 0 && text && !/[\r\n]/.test(text)) return selection.insertText(text)
  const blocks = $asItems(read.length > 0 ? read : readText(text))
  const [first] = blocks
  if (!first) return
  if (blocks.length === 1 && first.type === 'paragraph') selection.insertNodes($inlineNodes(first.runs))
  else selection.insertNodes($blockNodes(blocks))
}

export function registerPaste(editor: LexicalEditor): () => void {
  return mergeRegister(
    editor.registerCommand(
      PASTE_COMMAND,
      (event) => {
        // An input method on a phone pastes with an input event.
        const data = 'clipboardData' in event ? event.clipboardData : 'dataTransfer' in event ? event.dataTransfer : null
        event.preventDefault()
        if (data) $insert(data, false)
        return true
      },
      COMMAND_PRIORITY_HIGH,
    ),
    // A drop from a different app, and a word that the spelling check replaces.
    editor.registerCommand(
      CONTROLLED_TEXT_INSERTION_COMMAND,
      (event) => {
        if (typeof event === 'string' || !event.dataTransfer) return false
        $insert(event.dataTransfer, event.inputType === 'insertReplacementText')
        return true
      },
      COMMAND_PRIORITY_HIGH,
    ),
    editor.registerCommand(
      DROP_COMMAND,
      (event) => {
        if (!event.dataTransfer?.types.includes('Files')) return false
        // The browser opens a dropped file if nothing stops it.
        event.preventDefault()
        return true
      },
      COMMAND_PRIORITY_HIGH,
    ),
  )
}
