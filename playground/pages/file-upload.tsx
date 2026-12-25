// The playground page of the File upload: a simulated upload, each state, and a form for documents.
import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { FileUpload, isFileUploadComplete, type FileUploadFunction, type FileUploadItem } from '@monorithm/react/components/file-upload'
import { picture } from '../media/samples'
import { Section } from '../section'

export const title = 'File upload'
export const group = 'Media'

/** A simulated upload: 3 seconds, then 1.5 seconds of processing. A file with "fail" in its name fails one time. */
const failed = new Set<string>()
const upload: FileUploadFunction = (file, { signal, onProgress }) =>
  new Promise((resolve, reject) => {
    let sent = 0
    const timer = setInterval(() => {
      sent += 0.05
      onProgress(sent)
      if (file.name.includes('fail') && !failed.has(file.name) && sent > 0.6) {
        failed.add(file.name)
        clearInterval(timer)
        reject(new Error('No connection'))
      } else if (sent >= 1) {
        clearInterval(timer)
        setTimeout(() => resolve({ value: file.name }), 1500)
      }
    }, 150)
    signal.addEventListener('abort', () => clearInterval(timer))
  })

const photos: FileUploadItem[] = [20, 200, 120, 280, 330].map((hue, i) => ({ id: `photo-${i}`, name: `photo-${i + 1}.jpg`, kind: 'image', state: 'ready', preview: picture(hue) }))

const states: FileUploadItem[] = [
  { id: 'front', name: 'front.jpg', kind: 'image', state: 'ready', preview: picture(28) },
  { id: 'back', name: 'back-side-with-the-label.jpg', kind: 'image', state: 'uploading', progress: 0.64, preview: picture(210) },
  { id: 'demo', name: 'demo.mp4', kind: 'video', state: 'processing' },
  { id: 'side', name: 'side.jpg', kind: 'image', state: 'failed', file: new File([], 'side.jpg') },
  { id: 'heic', name: 'photo-of-the-detail.heic', kind: 'image', state: 'ready' },
  { id: 'clip', name: 'clip.mp4', kind: 'video', state: 'ready', seconds: 42 },
  { id: 'large', name: 'large.jpg', kind: 'image', state: 'refused', problem: 'Too large', message: 'large.jpg is 18 MB. The limit for an image is 15 MB.' },
  { id: 'long', name: 'tour.mp4', kind: 'video', state: 'refused', problem: 'Too long', message: 'tour.mp4 is 75 seconds. The limit for a video is 60 seconds.' },
]

function Live() {
  const [items, setItems] = useState<FileUploadItem[]>([])
  return (
    <>
      <FileUpload label="Photos and videos" onUpload={upload} onValueChange={setItems} />
      <p className="text-mono-small text-mono-fg-muted">{items.length === 0 ? 'No file.' : isFileUploadComplete(items) ? 'Each file is ready.' : 'Some files are not complete.'}</p>
    </>
  )
}

/** The form sends the value of each file that is ready. A reset brings the first files back. */
function InForm() {
  const [sent, setSent] = useState<string[]>()
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        setSent(new FormData(event.currentTarget).getAll('photos').map(String))
      }}
      onReset={() => setSent(undefined)}
    >
      <FileUpload
        label="Photos of the item"
        name="photos"
        onUpload={upload}
        limits={{ count: 6 }}
        defaultValue={photos.slice(0, 2).map((photo) => ({ ...photo, value: photo.name }))}
        help="Four photos or more give a better result."
        error={sent && sent.length < 3 ? 'Add one more photo.' : undefined}
      />
      <span className="flex items-center gap-3">
        <Button type="submit" size="sm">
          Send
        </Button>
        <Button type="reset" size="sm" variant="ghost">
          Reset
        </Button>
        <span className="text-mono-small text-mono-fg-2">{sent ? `The form sent: ${sent.join(', ') || 'nothing'}` : null}</span>
      </span>
    </form>
  )
}

export default function FileUploadPage() {
  return (
    <>
      <Section title="An upload: select, drop, or paste files" column>
        <Live />
      </Section>
      <Section title="A new sequence: drag, or select a file and its position" column>
        <FileUpload label="Photos" onUpload={upload} defaultValue={photos} />
      </Section>
      <Section title="In a form: the help text, the error, and the values" column>
        <InForm />
      </Section>
      <Section title="With an error, and disabled with its cause" column>
        <FileUpload label="Photos" optional onUpload={upload} error="Add a photo or remove this section." />
        <FileUpload label="Photos" onUpload={upload} defaultValue={photos.slice(0, 2)} disabled disabledReason="The files cannot change after the post is sent." />
      </Section>
      <Section title="States" column>
        <FileUpload label="States" onUpload={upload} defaultValue={states} />
      </Section>
      <Section title="Documents: PDF files and images, two files at most" column>
        <FileUpload
          label="Documents"
          onUpload={upload}
          accept=".pdf,image/jpeg,image/png"
          limits={{ count: 2, file: { bytes: 5_000_000 } }}
          defaultValue={[{ id: 'pdf', name: 'registration-certificate-2026.pdf', kind: 'file', state: 'ready' }]}
        />
      </Section>
    </>
  )
}
