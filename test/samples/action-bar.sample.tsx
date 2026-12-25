// The sample of the action bar for the test of the full package (src/package.test.tsx).
import { ActionBar } from '@monorithm/react/components/action-bar'
import { Button } from '@monorithm/react/components/button'
import type { Samples } from '../sample'

export const samples: Samples = {
  ActionBar: (props) => <ActionBar {...props} primary={<Button>Save</Button>} />,
}
