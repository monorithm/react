// The sample of the feed video for the test of the full package (src/package.test.tsx).
import { FeedAction, FeedVideo, VideoFeed } from '@monorithm/react/components/feed-video'
import { IconShare } from '@monorithm/react/icons'
import type { Samples } from '../sample'

export const samples: Samples = {
  FeedVideo: (props) => <FeedVideo {...props} src="clip.mp4" title="A clip" />,
  FeedAction: {
    inner: true,
    render: (props) => (
      <FeedVideo src="clip.mp4" title="A clip" actions={<FeedAction {...props} label="Share" icon={<IconShare />} />} />
    ),
  },
  VideoFeed: (props) => (
    <VideoFeed {...props} label="Clips">
      <FeedVideo src="clip.mp4" title="A clip" />
    </VideoFeed>
  ),
}
