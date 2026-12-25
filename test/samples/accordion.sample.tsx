// The sample of the accordion for the test of the full package (src/package.test.tsx).
import { Accordion } from '@monorithm/react/components/accordion'
import type { Samples } from '../sample'

export const samples: Samples = {
  Accordion: (props) => <Accordion {...props} items={[{ value: 'delivery', title: 'Delivery', panel: 'Two days' }]} defaultValue={['delivery']} />,
}
