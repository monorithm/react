// The sample of the phone field for the test of the full package (src/package.test.tsx).
import { PhoneField } from '@monorithm/react/components/phone-field'
import type { Samples } from '../sample'

export const samples: Samples = {
  PhoneField: { field: true, render: (props) => <PhoneField {...props} label="Phone number" defaultCountry="FR" locale="en" /> },
}
