// The sample of the audio player for the test of the full package (src/package.test.tsx).
import { AudioPlayer } from '@monorithm/react/components/audio-player'
import type { Samples } from '../sample'

export const samples: Samples = {
  AudioPlayer: (props) => <AudioPlayer {...props} src="message.mp3" title="A message" duration={12} />,
}
