// The sample of the identity line for the test of the full package (src/package.test.tsx).
import { IdentityLine } from '@monorithm/react/components/identity-line'
import type { Samples } from '../sample'

export const samples: Samples = {
  IdentityLine: (props) => <IdentityLine {...props} name="Sam Rivera" />,
}
