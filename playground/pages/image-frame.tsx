// The playground page of the Image frame: the ratios, the states, the radii, the small frames, and the shared photo.
import { type ReactNode, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@monorithm/react/components/button'
import { ImageFrame } from '@monorithm/react/components/image-frame'
import { MISSING, picture } from '../media/samples'
import { Section } from '../section'

export const title = 'Image frame'
export const group = 'Media'

/** The width is the width of the image. The figure has the width of its text when the text is wider, thus no two texts touch. */
const Item = ({ name, width, children }: { name: string; width: number; children: ReactNode }) => (
  <figure className="m-0 flex max-w-full flex-col gap-2">
    <div className="max-w-full" style={{ width }}>
      {children}
    </div>
    <figcaption className="text-mono-caption text-mono-fg-muted">{name}</figcaption>
  </figure>
)

/** Changes the page in a view transition. A browser with no view transitions changes it with no motion. */
const move = (change: () => void) => {
  if (document.startViewTransition) document.startViewTransition(() => flushSync(change))
  else change()
}

function SharedPhoto() {
  const [open, setOpen] = useState(false)
  // Two images with the same name. Only one of them shows at one time.
  const photo = { alt: 'Hills in the snow', src: picture(240), transitionName: 'hills/1' }
  return (
    <>
      {open ? (
        <Item key="page" name="The page: portrait, 4 : 5" width={320}>
          <ImageFrame {...photo} />
        </Item>
      ) : (
        <Item key="card" name="The card: square, 1 : 1" width={140}>
          <ImageFrame {...photo} ratio="square" />
        </Item>
      )}
      <Button variant="secondary" onClick={() => move(() => setOpen(!open))}>
        {open ? 'Back to the card' : 'Open the page'}
      </Button>
    </>
  )
}

export default function ImageFramePage() {
  return (
    <>
      <Section title="Ratios">
        <Item name="square, 1 : 1" width={180}>
          <ImageFrame alt="Hills at noon" ratio="square" src={picture(210, 800, 800)} first />
        </Item>
        <Item name="portrait, 4 : 5" width={180}>
          <ImageFrame alt="Hills in the morning" src={picture(30)} />
        </Item>
        <Item name="story, 9 : 16" width={140}>
          <ImageFrame alt="Hills in the evening" ratio="story" src={picture(280, 720, 1280)} />
        </Item>
        <Item name="wide, 16 : 9" width={320}>
          <ImageFrame alt="Hills in the rain" ratio="wide" src={picture(170, 1280, 720)} />
        </Item>
      </Section>
      <Section title="States">
        <Item name="Loading" width={180}>
          <ImageFrame alt="Hills" ratio="square" />
        </Item>
        <Item name="Loaded, with a thumbnail" width={180}>
          <ImageFrame alt="Hills" ratio="square" thumbnail={picture(120, 80, 80)} src={picture(120, 800, 800)} />
        </Item>
        <Item name="Failed" width={180}>
          <ImageFrame alt="Hills" ratio="square" src={MISSING} />
        </Item>
        <Item name="Processing" width={180}>
          <ImageFrame alt="Hills" ratio="square" processing />
        </Item>
      </Section>
      <Section title="Thumbnails, with the medium radius">
        {[0, 60, 120].map((hue) => (
          <Item key={hue} name="Loaded" width={64}>
            <ImageFrame alt="Hills" radius="md" src={picture(hue)} />
          </Item>
        ))}
        <Item name="Failed" width={64}>
          <ImageFrame alt="Hills" radius="md" src={MISSING} />
        </Item>
        <Item name="Processing" width={64}>
          <ImageFrame alt="Hills" radius="md" processing />
        </Item>
      </Section>
      <Section title="The same photo on a card and on a page">
        <SharedPhoto />
      </Section>
    </>
  )
}
