// The sample of the radio group for the test of the full package (src/package.test.tsx).
import { Radio, RadioGroup } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  RadioGroup: {
    field: true,
    render: (props) => (
      <RadioGroup {...props} label="Delivery" defaultValue="home">
        <Radio value="home" label="Home" />
        <Radio value="shop" label="Shop" />
      </RadioGroup>
    ),
  },
  Radio: {
    field: true,
    inner: true,
    render: (props) => (
      <RadioGroup label="Delivery" defaultValue="home">
        <Radio {...props} value="home" label="Home" />
        <Radio value="shop" label="Shop" />
      </RadioGroup>
    ),
  },
}
