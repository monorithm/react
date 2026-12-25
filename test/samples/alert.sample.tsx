// The sample of the alert for the test of the full package (src/package.test.tsx).
import { Alert, AlertStack } from '@monorithm/react/components/alert'
import type { Samples } from '../sample'

export const samples: Samples = {
  Alert: (props) => <Alert {...props} title="The payment failed" text="Use a different card." />,
  AlertStack: (props) => <AlertStack {...props} banners={[{ id: 'closed', title: 'Closed today', text: 'We open tomorrow.' }]} />,
}
