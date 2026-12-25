// The sample of the steps for the test of the full package (src/package.test.tsx).
import { Steps } from '@monorithm/react/components/steps'
import type { Samples } from '../sample'

export const samples: Samples = {
  Steps: (props) => <Steps {...props} label="Order" steps={[{ label: 'Cart' }, { label: 'Payment' }]} current={1} />,
}
