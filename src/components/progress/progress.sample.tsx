// The sample of the progress for the test of the full package (src/package.test.tsx).
import { ProgressBar, Skeleton, SkeletonShape, Spinner } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  ProgressBar: (props) => <ProgressBar {...props} label="Upload" value={40} />,
  Spinner: (props) => <Spinner {...props} label="Loading" />,
  Skeleton: (props) => <Skeleton {...props} label="Orders" loading shapes={<SkeletonShape />} />,
  SkeletonShape: (props) => <SkeletonShape {...props} />,
}
