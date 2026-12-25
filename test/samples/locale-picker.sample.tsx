// The sample of the locale picker for the test of the full package (src/package.test.tsx).
import { LocalePicker } from '@monorithm/react/components/locale-picker'
import type { Samples } from '../sample'

export const samples: Samples = {
  LocalePicker: { field: true, render: (props) => <LocalePicker {...props} languages={['en', 'fr']} regions={['FR', 'GB']} locale="en" /> },
}
