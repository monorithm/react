// The sample of the file upload for the test of the full package (src/package.test.tsx).
import { FileUpload } from '@monorithm/react/components/file-upload'
import type { Samples } from '../sample'

export const samples: Samples = {
  FileUpload: { field: true, render: (props) => <FileUpload {...props} label="Photos" onUpload={async () => {}} /> },
}
