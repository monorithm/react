// The sample of the stepper for the test of the full package (src/package.test.tsx).
import { Stepper } from '@monorithm/react/components/stepper'
import type { Samples } from '../sample'

export const samples: Samples = {
  Stepper: { field: true, render: (props) => <Stepper {...props} label="Quantity" defaultValue={2} /> },
}
