// The rules that keep only the eight formats in the text of Lexical. Lexical runs them in each change, before the change
// shows. Thus a format of a different source, for example underline from an input method, never shows
// (rich-text-editor/allowlist).
import { $isCodeNode, CodeNode } from '@lexical/code'
import { $getListDepth, $isListItemNode, $isListNode, ListItemNode, ListNode, registerListStrictIndentTransform } from '@lexical/list'
import { QuoteNode } from '@lexical/rich-text'
import { $createParagraphNode, $getNodeByKey, IS_BOLD, IS_CODE, IS_ITALIC, IS_STRIKETHROUGH, type LexicalEditor, mergeRegister, ParagraphNode, RootNode, TextNode } from 'lexical'
import { numberSpace } from '../prose/prose.variants'

const ALLOWED = IS_BOLD | IS_ITALIC | IS_STRIKETHROUGH | IS_CODE

/** The formats that stay: none in a code block, and only the code format in inline code. */
function $allowed(node: TextNode): number {
  if ($isCodeNode(node.getParent())) return 0
  const format = node.getFormat() & ALLOWED
  return format & IS_CODE ? IS_CODE : format
}

export function registerRules(editor: LexicalEditor): () => void {
  return mergeRegister(
    editor.registerNodeTransform(TextNode, (node) => {
      const format = $allowed(node)
      if (node.getFormat() !== format) node.setFormat(format)
      if (node.getStyle()) node.setStyle('')
    }),
    // A paragraph has no indent and no alignment. Each block takes the direction of its own text (rich-text-editor/direction).
    ...[ParagraphNode, QuoteNode, CodeNode, ListItemNode, ListNode].map((type) =>
      editor.registerNodeTransform<ParagraphNode | QuoteNode | CodeNode | ListItemNode | ListNode>(type, (node) => {
        if (node.getFormatType()) node.setFormat('')
        if (node.getDirection()) node.setDirection(null)
        if (!$isListItemNode(node) && node.getIndent() > 0) node.setIndent(0)
      }),
    ),
    // rich-text-editor/list-levels: an item can be only one level below the item before it, and a list has two levels.
    registerListStrictIndentTransform(editor),
    editor.registerNodeTransform(ListNode, (list) => {
      if ($getListDepth(list) > 2) for (const item of list.getChildren()) if ($isListItemNode(item)) item.setIndent(1)
    }),
    // prose/list: the numbers get the same space as in the text for the reader.
    editor.registerMutationListener(ListNode, (changes) =>
      editor.getEditorState().read(() => {
        for (const key of changes.keys()) {
          const list = $getNodeByKey(key)
          if (!$isListNode(list)) continue
          // An item that has only a list of the second level shows no number.
          const numbers = list.getChildren().filter((item) => !$isListItemNode(item) || !$isListNode(item.getFirstChild())).length
          const space = list.getListType() === 'number' ? numberSpace(list.getStart(), numbers) : undefined
          // Not an empty value: a list of the second level has an item of its own, and the styles would count it.
          editor.getElementByKey(key)?.style.setProperty('--prose-number-space', space ?? '0px')
        }
      }),
    ),
    editor.registerNodeTransform(RootNode, (root) => {
      if (root.isEmpty()) root.append($createParagraphNode())
    }),
  )
}
