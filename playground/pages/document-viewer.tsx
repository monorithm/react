// The playground page of the Document viewer: rendered pages, images, a long name, one page that cannot load, and the
// loading and failed states.
import { useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { type DocumentViewerPage, DocumentViewer } from '@monorithm/react/components/document-viewer'
import { MISSING, picture } from '../media/samples'
import { Section } from '../section'

export const title = 'Document viewer'
export const group = 'Media'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** One page of the sample statement: a table with four months. */
function StatementPage({ part }: { part: number }) {
  const months = MONTHS.slice(part * 4, part * 4 + 4)
  return (
    <div style={{ padding: 32, display: 'grid', gap: 20 }}>
      <h3 className="m-0 text-mono-title-3 font-mono-strong text-mono-fg-strong">Yearly statement 2026</h3>
      <p className="m-0 text-mono-small text-mono-fg-2">Part {part + 1} of 3. This page is an element of the app, thus its text stays sharp at each zoom, and the user can select it.</p>
      <table className="w-full border-collapse text-start text-mono-small text-mono-fg">
        <tbody>
          {months.map((month, i) => (
            <tr key={month} className="border-0 border-b border-solid border-mono-line-subtle">
              <th scope="row" className="py-(--mono-space-2) text-start font-mono-strong">
                {month}
              </th>
              <td className="py-(--mono-space-2) text-end tabular-nums">{(1240 + (part * 4 + i) * 85).toLocaleString('en')}.00</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="m-0 text-mono-small text-mono-fg-2">The amounts are samples. Page Down goes to the next page. The plus and minus keys change the zoom, and the 0 key goes back to 100 %.</p>
    </div>
  )
}
const statement: DocumentViewerPage[] = [0, 1, 2].map((part) => ({ render: <StatementPage part={part} />, label: `Months ${part * 4 + 1} to ${part * 4 + 4}` }))

const size = { width: 800, height: 1131 }
const photos: DocumentViewerPage[] = [28, 210, 120, 280, 60].map((hue, i) => ({ src: picture(hue, size.width, size.height), ...size, alt: `Sample ${i + 1}` }))
const mixed: DocumentViewerPage[] = [{ src: picture(200, 1200, 800), width: 1200, height: 800 }, { src: MISSING, ...size }, { src: picture(90) }]

export default function DocumentViewerPage() {
  const [last, setLast] = useState('No press')
  const [failed, setFailed] = useState(true)
  const actions = { onDownload: () => setLast('Download'), onShare: () => setLast('Share') }
  return (
    <>
      <Section title="Rendered pages, images, and a long file name">
        <DocumentViewer name="yearly-statement-2026.pdf" pages={statement} trigger={<Button>View the statement</Button>} {...actions} />
        <DocumentViewer name="photos-of-the-summer-workshop-in-the-garden-2026.pdf" pages={photos} trigger={<Button>View the photos</Button>} {...actions} />
        <DocumentViewer name="receipt.jpg" pages={[{ src: picture(330, 600, 1500), width: 600, height: 1500 }]} trigger={<Button>View one image</Button>} onDownload={actions.onDownload} />
      </Section>
      <Section title="The states: a page that cannot load, a document that loads, and a document that cannot load">
        <DocumentViewer name="three-sizes.pdf" pages={mixed} trigger={<Button>One page fails</Button>} {...actions} />
        <DocumentViewer name="large-report.pdf" trigger={<Button>Loading</Button>} {...actions} />
        <DocumentViewer
          name="old-contract.pdf"
          pages={statement}
          failed={failed}
          onRetry={() => setFailed(false)}
          onOpenChange={(open) => open && setFailed(true)}
          trigger={<Button>Failed</Button>}
          {...actions}
        />
      </Section>
      <p className="text-mono-small text-mono-fg-2">Last action of a viewer: {last}</p>
    </>
  )
}
