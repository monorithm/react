// The sample of the option group for the test of the full package (src/package.test.tsx).
import { OptionGroup } from '@monorithm/react/components/option-group'
import type { Samples } from '../sample'

export const samples: Samples = {
  OptionGroup: { field: true, render: (props) => <OptionGroup {...props} label="Size" options={[{ value: 's', label: 'Small' }]} /> },
}
