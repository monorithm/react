// The playground page of the Document row: each state, a live upload, and a narrow list.
import { useEffect, useState } from 'react'
import { DocumentList, DocumentRow } from '@monorithm/react/components/document-row'
import { Section } from '../section'

export const title = 'Document row'
export const group = 'Media'

const nothing = () => {}

function LiveUpload() {
  const size = 4_800_000
  const [uploaded, setUploaded] = useState(0)
  const [state, setState] = useState<'uploading' | 'examining' | 'ready' | 'failed'>('uploading')
  useEffect(() => {
    if (state === 'examining') {
      const timer = setTimeout(() => setState('ready'), 2000)
      return () => clearTimeout(timer)
    }
    if (state !== 'uploading') return
    const timer = setInterval(() => setUploaded((n) => Math.min(n + 320_000, size)), 200)
    return () => clearInterval(timer)
  }, [state])
  useEffect(() => {
    if (uploaded >= size) setState('examining')
  }, [uploaded])
  const row = { name: 'monthly-report-with-a-long-name-2026.pdf', size, details: '12 pages', onView: nothing, onDownload: nothing }
  const restart = () => {
    setUploaded(0)
    setState('uploading')
  }
  return state === 'uploading' ? (
    <DocumentRow {...row} state="uploading" uploaded={uploaded} onCancel={() => setState('failed')} />
  ) : state === 'failed' ? (
    <DocumentRow {...row} state="failed" message="You stopped the upload." onRetry={restart} onRemove={restart} />
  ) : (
    <DocumentRow {...row} state={state} />
  )
}

export default function DocumentRowPage() {
  const rows = [
    <DocumentRow key="1" name="payout-statement-october-2026.pdf" size={240_000} details="3 pages" onView={nothing} onDownload={nothing} />,
    <DocumentRow key="2" name="orders-october-2026.csv" size={18_000} details="214 rows" onView={nothing} onDownload={nothing} />,
    <DocumentRow key="3" name="delivery-note-10482.pdf" size={240_000} state="uploading" uploaded={96_000} onCancel={nothing} />,
    <DocumentRow key="4" name="receipt-10482.jpg" state="examining" />,
    <DocumentRow key="5" name="price-list.docx" state="refused" message="You cannot use this file type. Use PDF, JPG, or PNG." onRemove={nothing} />,
    <DocumentRow key="6" name="contract-signed.pdf" size={1_440_000} state="failed" onRetry={nothing} onRemove={nothing} />,
  ]
  return (
    <>
      <Section title="States" column>
        <DocumentList label="Files">{rows}</DocumentList>
      </Section>
      <Section title="An upload, from the start to the end" column>
        <DocumentList label="Uploads">
          <LiveUpload key="live" />
        </DocumentList>
      </Section>
      <Section title="In 300 px: the name is cut in the middle">
        <div style={{ width: 300 }}>
          <DocumentList label="Files in a narrow list">{rows}</DocumentList>
        </div>
      </Section>
    </>
  )
}
