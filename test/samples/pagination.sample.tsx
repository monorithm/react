// The sample of the pagination for the test of the full package (src/package.test.tsx).
import { Pagination } from '@monorithm/react/components/pagination'
import type { Samples } from '../sample'

export const samples: Samples = {
  Pagination: (props) => <Pagination {...props} layout="pages" page={2} pageCount={5} />,
}
