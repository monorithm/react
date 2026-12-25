// The sample of the button for the test of the full package (src/package.test.tsx).
import { Button } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Button: (props) => <Button {...props}>Save</Button>,
}
