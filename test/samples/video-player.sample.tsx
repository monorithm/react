// The sample of the video player for the test of the full package (src/package.test.tsx).
import { VideoPlayer } from '@monorithm/react/components/video-player'
import type { Samples } from '../sample'

export const samples: Samples = {
  VideoPlayer: (props) => <VideoPlayer {...props} src="clip.mp4" title="A clip" />,
}
