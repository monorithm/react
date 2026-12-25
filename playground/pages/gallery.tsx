// The playground page of the Gallery: six photos, many photos, a square ratio, and a photo that cannot load.
import { Gallery } from '@monorithm/react/components/gallery'
import { MISSING, picture } from '../media/samples'
import { Section } from '../section'

export const title = 'Gallery'
export const group = 'Media'

const photos = [28, 210, 120, 280, 330, 60].map((hue, i) => ({ src: picture(hue), alt: ['Front', 'Side with the zipper', 'Back', undefined, 'Inside pocket', 'Strap'][i] }))
const many = Array.from({ length: 14 }, (_, i) => ({ src: picture(i * 25 + 3) }))
const square = [200, 20].map((hue) => ({ src: picture(hue, 800, 800) }))

export default function GalleryPage() {
  return (
    <>
      <Section title="Six photos: thumbnails and arrows, or a swipe and dots in a narrow window" column>
        <div style={{ maxWidth: 480 }}>
          <Gallery title="Travel bag" photos={photos} first />
        </div>
      </Section>
      <Section title="More than six photos: the counter only" column>
        <div style={{ maxWidth: 480 }}>
          <Gallery title="Lamp" photos={many} defaultIndex={3} />
        </div>
      </Section>
      <Section title="A square ratio, and one photo with no thumbnails" column>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 24, maxWidth: 560 }}>
          <Gallery title="Cup" photos={square} ratio="square" />
          <Gallery title="Chair" photos={[{ src: picture(90, 800, 800) }]} ratio="square" />
        </div>
      </Section>
      <Section title="A photo that cannot load" column>
        <div style={{ maxWidth: 320 }}>
          <Gallery title="Vase" photos={[{ src: MISSING }, { src: picture(160) }]} />
        </div>
      </Section>
    </>
  )
}
