// The sample of the prose for the test of the full package (src/package.test.tsx).
import { Prose } from '@monorithm/react/components/prose'
import type { Samples } from '../sample'

export const samples: Samples = {
  Prose: (props) => <Prose {...props} markdown="A **strong** word" />,
}
