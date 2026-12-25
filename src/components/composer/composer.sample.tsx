// The sample of the composer for the test of the full package (src/package.test.tsx).
import { Composer } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Composer: { field: true, render: (props) => <Composer {...props} label="Add a comment" onSend={() => {}} /> },
}
