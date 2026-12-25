// The sample of the segmented control for the test of the full package (src/package.test.tsx).
import { SegmentedControl } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  SegmentedControl: {
    field: true,
    render: (props) => (
      <SegmentedControl
        {...props}
        label="View"
        defaultValue="list"
        segments={[
          { value: 'list', label: 'List' },
          { value: 'grid', label: 'Grid' },
        ]}
      />
    ),
  },
}
