import { language, tokens } from '@monorithm/react/tokens/values'
import { Section } from '../section'

export const title = 'Tokens'
export const group = 'Foundations'

const name = (path: string) => `--mono-${path.replaceAll('.', '-')}`
const paths = Object.keys(tokens)
const start = (prefix: string) => paths.filter((p) => p.startsWith(prefix))
const typeSizes = start('font-size.').map((p) => p.slice('font-size.'.length))

export default function TokensPage() {
  return (
    <>
      <p className="mb-(--mono-space-6) text-mono-fg-2">Language {language}</p>
      {(['color.role.', 'color.chart.', 'color.neutral.'] as const).map((prefix) => (
        <Section key={prefix} title={prefix.slice(0, -1)}>
          {start(prefix).map((p) => (
            <figure key={p} className="w-28">
              <div className="h-12 rounded-mono-md border border-mono-line forced-color-adjust-none" style={{ background: `var(${name(p)})` }} />
              <figcaption className="mt-(--mono-space-1) text-mono-caption text-mono-fg-muted">{p.slice(prefix.length)}</figcaption>
            </figure>
          ))}
        </Section>
      ))}
      <Section title="Type" column>
        {typeSizes.map((size) => (
          <p key={size} className="text-mono-fg-strong" style={{ fontSize: `var(--mono-font-size-${size})`, lineHeight: `var(--mono-line-height-${size}, 1.4)`, letterSpacing: `var(--mono-letter-spacing-${size})` }}>
            {size}
          </p>
        ))}
      </Section>
      <Section title="Space" column>
        {start('space.').map((p) => (
          <div key={p} className="flex items-center gap-(--mono-space-3) text-mono-caption text-mono-fg-muted">
            <span className="w-28">{p}</span>
            <span className="h-(--mono-space-3) bg-mono-accent" style={{ width: `var(${name(p)})` }} />
          </div>
        ))}
      </Section>
      <Section title="The page grid" column>
        <div className="mono-grid w-full text-mono-caption text-mono-fg-muted">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="rounded-mono-sm bg-mono-selected p-(--mono-space-2) text-center">
              {i + 1}
            </span>
          ))}
        </div>
      </Section>
      <Section title="Media ratios">
        {(['square', 'portrait', 'story', 'wide'] as const).map((ratio) => (
          <figure key={ratio} className="w-28">
            <div className="rounded-mono-md bg-mono-selected" style={{ aspectRatio: `var(--mono-ratio-${ratio})` }} />
            <figcaption className="mt-(--mono-space-1) text-mono-caption text-mono-fg-muted">{ratio}</figcaption>
          </figure>
        ))}
      </Section>
    </>
  )
}
