// The playground page of the Image frame: the ratios, the states, the radii, and the small frames.
import type { ReactNode } from 'react'
import { ImageFrame } from '@monorithm/react/components/image-frame'
import { MISSING, picture } from '../media/samples'
import { Section } from '../section'

export const title = 'Image frame'
export const group = 'Media'

const Item = ({ name, width, children }: { name: string; width: number; children: ReactNode }) => (
  <figure className="m-0 flex flex-col gap-2" style={{ width }}>
    {children}
    <figcaption className="text-mono-caption text-mono-fg-muted">{name}</figcaption>
  </figure>
)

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
    </>
  )
}
