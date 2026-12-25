import { useState } from 'react'
import { IconComment, IconSave, IconSaveFilled, IconShare } from '@monorithm/react/icons'
import { Button } from '@monorithm/react/components/button'
import { FeedAction, FeedVideo, VideoFeed } from '@monorithm/react/components/feed-video'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { picture } from '../media/samples'
import { NO_VIDEO, useClip } from '../media/video'
import { Section } from '../section'

export const title = 'Feed video'
export const group = 'Media'

function Actions() {
  const [saved, setSaved] = useState(false)
  return (
    <>
      <FeedAction
        label={`Save, ${saved ? '1,205' : '1,204'} saves`}
        icon={<IconSave />}
        pressedIcon={<IconSaveFilled />}
        count="1.2K"
        pressed={saved}
        onClick={() => setSaved(!saved)}
      />
      <FeedAction label="Comments, 128" icon={<IconComment />} count="128" />
      <FeedAction label="Share" icon={<IconShare />} />
    </>
  )
}

function Information({ name, text }: { name: string; text: string }) {
  return (
    <>
      <IdentityLine name={name} />
      <span>{text}</span>
      <Button size="sm" variant="secondary">
        Travel bag, $48
      </Button>
    </>
  )
}

const LONG = 'The workshop makes each bag by hand. One person cuts the leather, and a different person sews it. '

export default function FeedVideoPage() {
  const [feed, setFeed] = useState('you')
  const feeds = (
    <SegmentedControl
      label="Feed"
      block={false}
      segments={[
        { value: 'following', label: 'Following' },
        { value: 'you', label: 'For you' },
      ]}
      value={feed}
      onValueChange={setFeed}
    />
  )
  const one = useClip({ seconds: 8, width: 270, height: 480, hue: 210 })
  const two = useClip({ seconds: 6, width: 270, height: 480, hue: 30 })
  const three = useClip({ seconds: 10, width: 270, height: 480, hue: 130 })
  const square = useClip({ seconds: 6, width: 320, height: 320, hue: 280 })
  const wide = useClip({ seconds: 6, width: 480, height: 270, hue: 60 })
  return (
    <>
      <Section title="A feed: the up and down keys go to the previous and the next post" column>
        <div style={{ height: 640 }}>
          <VideoFeed label={feed === 'you' ? 'For you' : 'Following'}>
            <FeedVideo src={one} title="New travel bags, by Alex Kim" poster={picture(210, 540, 960)} duration={8} heading={feeds} actions={<Actions />}>
              <Information name="Alex Kim" text="New travel bags are available." />
            </FeedVideo>
            <FeedVideo src={two} title="Morning light, by Sam Lee" poster={picture(30, 540, 960)} duration={6} heading={feeds} actions={<Actions />}>
              <Information name="Sam Lee" text="The workshop at six in the morning." />
            </FeedVideo>
            <FeedVideo src={three} title="The hills, by Kai Ito" poster={picture(130, 540, 960)} duration={10} heading={feeds} actions={<Actions />}>
              <Information name="Kai Ito" text="A walk above the valley." />
            </FeedVideo>
          </VideoFeed>
        </div>
      </Section>
      <Section title="The data saver, and a video that cannot play">
        <div style={{ width: 260 }}>
          <FeedVideo dataSaver src={one} title="Data saver" poster={picture(210, 540, 960)} duration={45} heading="For you">
            <IdentityLine name="Alex Kim" />
          </FeedVideo>
        </div>
        <div style={{ width: 260 }}>
          <FeedVideo src={NO_VIDEO} title="Failed" poster={picture(0, 540, 960)} heading="For you">
            <IdentityLine name="Alex Kim" />
          </FeedVideo>
        </div>
      </Section>
      <Section title="The ratio of the video: 1 to 1, and 16 to 9">
        <div style={{ width: 300 }}>
          <FeedVideo ratio="square" src={square} title="The studio" poster={picture(280, 640, 640)} heading="For you">
            <IdentityLine name="Alex Kim" />
          </FeedVideo>
        </div>
        <div style={{ width: 460 }}>
          <FeedVideo ratio="wide" src={wide} title="The road" poster={picture(60, 960, 540)} heading="For you">
            <IdentityLine name="Kai Ito" />
          </FeedVideo>
        </div>
      </Section>
      <Section title="A long text scrolls below the top row">
        <div style={{ width: 260 }}>
          <FeedVideo src={two} title="How we make a bag" poster={picture(30, 540, 960)} heading="For you" actions={<Actions />}>
            <Information name="Sam Lee" text={LONG.repeat(6)} />
          </FeedVideo>
        </div>
      </Section>
    </>
  )
}
