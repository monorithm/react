// The sample of the switch for the test of the full package (src/package.test.tsx).
import { Switch } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Switch: { field: true, render: (props) => <Switch {...props} label="Offers" defaultChecked /> },
}
