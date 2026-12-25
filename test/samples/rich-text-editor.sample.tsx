// The sample of the rich text editor for the test of the full package (src/package.test.tsx).
import { RichTextEditor } from '@monorithm/react/components/rich-text-editor'
import type { Samples } from '../sample'

export const samples: Samples = {
  RichTextEditor: { field: true, render: (props) => <RichTextEditor {...props} label="Description" /> },
}
