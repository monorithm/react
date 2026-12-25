// The sample of the multi combobox for the test of the full package (src/package.test.tsx).
import { MultiCombobox } from '@monorithm/react/components/multi-combobox'
import type { Samples } from '../sample'

export const samples: Samples = {
  MultiCombobox: { field: true, render: (props) => <MultiCombobox {...props} label="Countries" options={[{ value: 'fr', label: 'France' }]} /> },
}
