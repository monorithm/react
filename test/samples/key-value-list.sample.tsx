// The sample of the key value list for the test of the full package (src/package.test.tsx).
import { KeyValueList } from '@monorithm/react/components/key-value-list'
import type { Samples } from '../sample'

export const samples: Samples = {
  KeyValueList: (props) => <KeyValueList {...props} items={[{ label: 'Total', value: '12' }]} />,
}
