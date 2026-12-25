// The sample of the timeline for the test of the full package (src/package.test.tsx).
import { Timeline } from '@monorithm/react/components/timeline'
import type { Samples } from '../sample'

export const samples: Samples = {
  Timeline: (props) => <Timeline {...props} label="Order" steps={[{ label: 'Paid', date: '20 November' }]} current={0} />,
}
