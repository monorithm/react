// The sample of the image frame for the test of the full package (src/package.test.tsx).
import { ImageFrame } from '@monorithm/react/components/image-frame'
import type { Samples } from '../sample'

export const samples: Samples = {
  ImageFrame: (props) => <ImageFrame {...props} src="photo.jpg" alt="A bag" />,
}
