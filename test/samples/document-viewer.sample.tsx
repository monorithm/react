// The sample of the document viewer for the test of the full package (src/package.test.tsx).
import { DocumentViewer } from '@monorithm/react/components/document-viewer'
import type { Samples } from '../sample'

export const samples: Samples = {
  DocumentViewer: (props) => <DocumentViewer {...props} name="report.pdf" pages={[{ src: 'page.png', alt: 'Totals' }]} defaultOpen />,
}
