// The sample of the select for the test of the full package (src/package.test.tsx).
import { Select } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Select: { field: true, render: (props) => <Select {...props} label="Size" options={[{ value: 's', label: 'Small' }]} /> },
}
