// The sample of the tabs for the test of the full package (src/package.test.tsx).
import { Tabs } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Tabs: (props) => (
    <Tabs
      {...props}
      label="Account"
      tabs={[
        { value: 'orders', label: 'Orders', panel: 'The orders' },
        { value: 'data', label: 'Data', panel: 'The data' },
      ]}
    />
  ),
}
