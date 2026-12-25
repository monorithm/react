import { VideoPlayer } from '@monorithm/react/components/video-player'
import { picture } from '../media/samples'
import { captions, NO_VIDEO, useClip } from '../media/video'
import { Section } from '../section'

export const title = 'Video player'
export const group = 'Media'

const LINES = ['The loom is ready.', 'Each bag takes two days to make.', 'We cut the handles from one piece of leather.\nThen we sew them by hand.', 'The last step is the lining.']

export default function VideoPlayerPage() {
  const long = useClip({ seconds: 45 })
  const short = useClip({ seconds: 4, hue: 30 })
  const tall = useClip({ seconds: 8, width: 270, height: 480, hue: 130 })
  return (
    <>
      <Section title="With captions" column>
        <VideoPlayer src={long} title="How we make a bag" poster={picture(210, 1280, 720)} duration={45} captions={{ src: captions(LINES, 45), language: 'en' }} defaultCaptions />
      </Section>
      <Section title="A short video, for the end state" column>
        <VideoPlayer src={short} title="Morning light" />
      </Section>
      <Section title="A small player, and a video with a different ratio" column>
        <div style={{ width: 300 }}>
          <VideoPlayer src={tall} title="A tall video" captions={{ src: captions(LINES, 8), language: 'en' }} defaultCaptions />
        </div>
      </Section>
      <Section title="Failed" column>
        <VideoPlayer src={NO_VIDEO} title="A video that cannot play" />
      </Section>
    </>
  )
}
