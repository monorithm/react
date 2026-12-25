// The sample of the icon button for the test of the full package (src/package.test.tsx).
import { IconButton } from './index'
import { IconClose } from '@monorithm/react/icons'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  IconButton: (props) => <IconButton {...props} label="Close" icon={<IconClose />} />,
}
