// The sample of the address field for the test of the full package (src/package.test.tsx).
import { AddressField, type AddressFieldFormat } from '@monorithm/react/components/address-field'
import type { Samples } from '../sample'

const formats: AddressFieldFormat[] = [{ country: 'DE', parts: [{ part: 'name', label: 'Name' }, { part: 'city', label: 'City' }], lines: ['{name}', '{city}'] }]

export const samples: Samples = {
  AddressField: { field: true, render: (props) => <AddressField {...props} label="Address" formats={formats} /> },
}
