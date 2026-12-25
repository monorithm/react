// The sample of the list row for the test of the full package (src/package.test.tsx).
import { List, ListRow } from '@monorithm/react/components/list-row'
import type { Samples } from '../sample'

export const samples: Samples = {
  List: (props) => (
    <List {...props} label="Orders">
      <ListRow title="Order 12" />
    </List>
  ),
  ListRow: {
    inner: true,
    render: (props) => (
      <List label="Orders">
        <ListRow {...props} title="Order 12" href="#12" />
      </List>
    ),
  },
}
