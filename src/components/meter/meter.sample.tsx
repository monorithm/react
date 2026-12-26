// The sample of the meter for the test of the full package (src/package.test.tsx).
import type { Samples } from '@monorithm/react/test/sample'
import { Meter } from './index'

export const samples: Samples = {
  Meter: (props) => <Meter {...props} label="Steps today" value={8420} max={10000} locale="en" />,
}
