// The sample of the text field for the test of the full package (src/package.test.tsx).
import { MoneyField, TextField } from '@monorithm/react/components/text-field'
import type { Samples } from '../sample'

export const samples: Samples = {
  TextField: { field: true, render: (props) => <TextField {...props} label="Name" /> },
  MoneyField: { field: true, render: (props) => <MoneyField {...props} label="Price" currency="EUR" locale="en" /> },
}
