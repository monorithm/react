// The sample of the breadcrumb for the test of the full package (src/package.test.tsx).
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import type { Samples } from '../sample'

export const samples: Samples = {
  Breadcrumb: (props) => <Breadcrumb {...props} items={[{ label: 'Orders', href: '#orders' }, { label: 'Order 12' }]} />,
}
