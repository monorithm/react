// The sample of the app bar for the test of the full package (src/package.test.tsx).
import { AppBar, AppBarSwitcher } from '@monorithm/react/components/app-bar'
import type { Samples } from '../sample'

export const samples: Samples = {
  AppBar: (props) => <AppBar {...props} variant="primary" title="Orders" />,
  AppBarSwitcher: (props) => <AppBarSwitcher {...props} name="Sample shop" />,
}
