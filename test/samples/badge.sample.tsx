// The sample of the badge for the test of the full package (src/package.test.tsx).
import { Badge, BadgeCount } from '@monorithm/react/components/badge'
import type { Samples } from '../sample'

export const samples: Samples = {
  Badge: (props) => <Badge {...props}>New</Badge>,
  BadgeCount: (props) => <BadgeCount {...props} value={3} />,
}
