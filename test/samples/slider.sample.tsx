// The sample of the slider for the test of the full package (src/package.test.tsx).
import { Slider } from '@monorithm/react/components/slider'
import type { Samples } from '../sample'

export const samples: Samples = {
  Slider: { field: true, render: (props) => <Slider {...props} label="Distance" defaultValue={20} /> },
}
