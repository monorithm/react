// The sample of the date picker for the test of the full package (src/package.test.tsx).
import { DatePicker } from '@monorithm/react/components/date-picker'
import type { Samples } from '../sample'

export const samples: Samples = {
  DatePicker: { field: true, render: (props) => <DatePicker {...props} label="Day" locale="en" today="2026-11-20" /> },
}
