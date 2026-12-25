// The look of the Identity line (contract: ir/contracts/identity-line.json). Each size comes from the tokens and from
// --mono-identity-line-* (components.css). The Avatar brings its own look.

export type IdentityLineVariant = 'inline' | 'stacked'

/** The line: the avatar at the start side, then the texts (identity-line/layout). It can become narrow. */
export const line = 'inline-flex min-w-0 max-w-full items-center align-middle'
export const lineGaps: Record<IdentityLineVariant, string> = {
  inline: 'gap-(--mono-identity-line-gap)',
  stacked: 'gap-(--mono-identity-line-stacked-gap)',
}

/** The line as a link: the minimum target of the density (identity-line/target), with the ring on a small radius. */
export const lineLink = 'group/identity cursor-pointer rounded-mono-sm text-inherit no-underline min-h-(--mono-size-target-min)'

export const texts: Record<IdentityLineVariant, string> = {
  inline: 'flex min-w-0 items-baseline gap-(--mono-identity-line-gap)',
  stacked: 'flex min-w-0 flex-col items-start gap-(--mono-identity-line-text-gap)',
}

/** identity-line/long: in a row, the handle becomes shorter before the name. The name goes to a second line, and it is never cut. */
export const name = 'max-w-full wrap-break-word text-mono-small font-mono-strong text-mono-fg'
export const nameShrink: Record<IdentityLineVariant, string> = { inline: 'min-w-0 shrink', stacked: '' }
/** identity-line/link: at hover, the name has an underline. Tailwind puts hover: in @media (hover: hover). */
export const nameLink = 'underline-offset-3 group-hover/identity:underline'
export const handle = 'max-w-full truncate text-mono-caption text-mono-fg-muted'
export const handleShrink: Record<IdentityLineVariant, string> = { inline: 'min-w-0 shrink-[9999]', stacked: '' }
