// The sample of the combobox for the test of the full package (src/package.test.tsx).
import { Combobox } from '@monorithm/react/components/combobox'
import type { Samples } from '../sample'

export const samples: Samples = {
  Combobox: { field: true, render: (props) => <Combobox {...props} label="Country" options={[{ value: 'fr', label: 'France' }]} /> },
}
