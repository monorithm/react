// The sample of the audio recorder for the test of the full package (src/package.test.tsx).
import { AudioRecorder } from '@monorithm/react/components/audio-recorder'
import type { Samples } from '../sample'

export const samples: Samples = {
  AudioRecorder: (props) => <AudioRecorder {...props} onSend={() => {}} />,
}
