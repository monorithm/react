// The sample of the text for the test of the full package (src/package.test.tsx).
import { Heading, Text, TextLink } from '@monorithm/react/components/text'
import type { Samples } from '../sample'

export const samples: Samples = {
  Heading: (props) => <Heading {...props} level={2}>Orders</Heading>,
  Text: (props) => <Text {...props}>Text</Text>,
  TextLink: (props) => (
    <TextLink {...props} href="#orders">
      Orders
    </TextLink>
  ),
}
