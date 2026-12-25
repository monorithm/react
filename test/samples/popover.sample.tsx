// The sample of the popover for the test of the full package (src/package.test.tsx).
import { Popover } from '@monorithm/react/components/popover'
import { Button } from '@monorithm/react/components/button'
import type { Samples } from '../sample'

export const samples: Samples = {
  Popover: (props) => (
    <Popover {...props} trigger={<Button>Filter</Button>} title="Filter" defaultOpen>
      Text
    </Popover>
  ),
}
