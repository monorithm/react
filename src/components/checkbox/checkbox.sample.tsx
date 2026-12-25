// The sample of the checkbox for the test of the full package (src/package.test.tsx).
import { Checkbox } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Checkbox: { field: true, render: (props) => <Checkbox {...props} label="Gift wrap" defaultChecked /> },
}
