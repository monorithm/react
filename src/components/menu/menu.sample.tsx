// The sample of the menu for the test of the full package (src/package.test.tsx).
import { Menu } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  // The trigger is the element of the menu.
  Menu: { inner: true, render: (props) => <Menu {...props} label="Actions" items={[{ label: 'Copy' }, { label: 'Move' }]} /> },
}
