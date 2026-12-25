// The sample of the dialog for the test of the full package (src/package.test.tsx).
import { Dialog } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Dialog: (props) => <Dialog {...props} title="Remove the item?" description="You cannot undo this." confirmLabel="Remove" cancelLabel="Keep" defaultOpen />,
}
