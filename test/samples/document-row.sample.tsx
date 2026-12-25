// The sample of the document row for the test of the full package (src/package.test.tsx).
import { DocumentList, DocumentRow } from '@monorithm/react/components/document-row'
import type { Samples } from '../sample'

export const samples: Samples = {
  DocumentRow: (props) => <DocumentRow {...props} name="report.pdf" size={24_000} />,
  DocumentList: (props) => (
    <DocumentList {...props} label="Files">
      <DocumentRow name="report.pdf" size={24_000} />
    </DocumentList>
  ),
}
