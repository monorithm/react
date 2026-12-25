// The sample of the tooltip for the test of the full package (src/package.test.tsx).
import { Tooltip } from '@monorithm/react/components/tooltip'
import { Button } from '@monorithm/react/components/button'
import type { Samples } from '../sample'

export const samples: Samples = {
  Tooltip: (props) => (
    <Tooltip {...props} label="Copy the link">
      <Button>Copy</Button>
    </Tooltip>
  ),
}
