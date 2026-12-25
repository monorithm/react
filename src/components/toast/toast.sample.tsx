// The sample of the toast for the test of the full package (src/package.test.tsx).
import { ToastProvider } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  ToastProvider: (props) => (
    <ToastProvider {...props} defaultToasts={[{ tone: 'success', title: 'Saved' }]}>
      The page
    </ToastProvider>
  ),
}
