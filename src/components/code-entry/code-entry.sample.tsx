// The sample of the code entry for the test of the full package (src/package.test.tsx).
import { CodeEntry } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  CodeEntry: { field: true, render: (props) => <CodeEntry {...props} label="Code" /> },
}
