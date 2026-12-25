// The sample of the chip for the test of the full package (src/package.test.tsx).
import { Chip, ChipGroup } from '@monorithm/react/components/chip'
import type { Samples } from '../sample'

export const samples: Samples = {
  Chip: (props) => <Chip {...props}>Open</Chip>,
  ChipGroup: (props) => (
    <ChipGroup {...props} label="State">
      <Chip>Open</Chip>
    </ChipGroup>
  ),
}
