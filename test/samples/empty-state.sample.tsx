// The sample of the empty state for the test of the full package (src/package.test.tsx).
import { EmptyState } from '@monorithm/react/components/empty-state'
import type { Samples } from '../sample'

export const samples: Samples = {
  EmptyState: (props) => <EmptyState {...props} title="No orders" text="Your orders show here." />,
}
