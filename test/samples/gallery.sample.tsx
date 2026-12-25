// The sample of the gallery for the test of the full package (src/package.test.tsx).
import { Gallery } from '@monorithm/react/components/gallery'
import type { Samples } from '../sample'

export const samples: Samples = {
  Gallery: (props) => <Gallery {...props} title="A bag" photos={[{ src: 'front.jpg' }, { src: 'back.jpg' }]} />,
}
