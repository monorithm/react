// The sample of the bottom sheet for the test of the full package (src/package.test.tsx).
import { BottomSheet } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  BottomSheet: (props) => (
    <BottomSheet {...props} title="Options" defaultOpen>
      Text
    </BottomSheet>
  ),
}
