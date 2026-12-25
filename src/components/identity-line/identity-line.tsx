// The Identity line of the language (contract: ir/contracts/identity-line.json): the avatar, the name, and the handle of a
// person or of an organization. The Avatar is decorative, because the name is next to it (identity-line/name-once).
// Base UI (useRender) gives the render prop for the link of the router.
import { useRender } from '@base-ui/react/use-render'
import type { AnchorHTMLAttributes, MouseEvent, ReactElement, ReactNode, Ref } from 'react'
import { Avatar, type AvatarSize, type AvatarKind } from '../avatar'
import { cx } from '@monorithm/react/lib/cx'
import { isEmpty } from '@monorithm/react/lib/is-empty'
import { FOCUS } from '@monorithm/react/lib/row'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconVerifiedFilled } from '@monorithm/react/icons'
import {
  handle as handleClass,
  handleShrink,
  type IdentityLineVariant,
  line,
  lineGaps,
  lineLink,
  name as nameClass,
  nameLink,
  nameShrink,
  texts,
  verifiedEnd,
  verifiedSign,
} from './identity-line.variants'

/** The other attributes go to the root, for example data-testid. A line with a URL can also have `target` and `rel`. */
export interface IdentityLineProps extends Omit<AnchorHTMLAttributes<HTMLElement>, 'children' | 'type' | 'onClick'> {
  /** The name of the person or of the organization. It also gives the initials of the avatar. */
  name: string
  /** The handle, for example "@alexkim", or a second text, for example a role. */
  handle?: ReactNode
  /** The account is verified: a sign in the accent color comes after the name (identity-line/verified). */
  verified?: boolean
  /** The name of the sign for assistive technology, for example "Verified seller". The default is "Verified account". */
  verifiedLabel?: string
  /** The URL of the photo: the thumbnail, 160 px wide. */
  src?: string
  /** person: a round avatar (the default). organization: a rounded square (identity-line/avatar). */
  kind?: AvatarKind
  /** inline: one line (the default). stacked: the handle is below the name (identity-line/layout). */
  variant?: IdentityLineVariant
  /** The URL of the page of the person. With it, the full line is one link (identity-line/link). */
  href?: string
  /** The link of the router, for example `<NextLink href="/people/7" />`. The full line is then one link. */
  render?: ReactElement
  /** Called at the press on the link. The moment press comes first (identity-line/moment). */
  onClick?: (event: MouseEvent<HTMLElement>) => void
  className?: string
  ref?: Ref<HTMLElement>
}

const avatarSizes: Record<IdentityLineVariant, AvatarSize> = { inline: 'xs', stacked: 'md' }

export function IdentityLine({
  name,
  handle,
  verified = false,
  verifiedLabel = 'Verified account',
  src,
  kind = 'person',
  variant = 'inline',
  href,
  render,
  onClick,
  className,
  ref,
  ...native
}: IdentityLineProps) {
  const emit = useMoment('identity-line')
  // identity-line/static: with no href and no link of the router, the line is a text.
  const link = href !== undefined || render !== undefined
  const nameLook = cx(nameClass, nameShrink[variant])
  const nameText = (
    <bdi data-part="name" className={cx(!verified && nameLook, link && nameLink)}>
      {name}
    </bdi>
  )
  const content = (
    <>
      <Avatar decorative name={name} src={src} kind={kind} size={avatarSizes[variant]} />
      <span className={texts[variant]}>
        {/* identity-line/verified: the sign is a part of the text after the name, but not of the name. Thus it is at the end side. */}
        {verified ? (
          <span className={nameLook}>
            {nameText}
            <span className={verifiedEnd}>
              {' '}
              <IconVerifiedFilled data-part="verified" title={verifiedLabel} className={verifiedSign} />
            </span>
          </span>
        ) : (
          nameText
        )}{' '}
        {isEmpty(handle) ? null : (
          <bdi data-part="handle" className={cx(handleClass, handleShrink[variant])}>
            {handle}
          </bdi>
        )}
      </span>
    </>
  )
  return useRender({
    defaultTagName: link ? 'a' : 'span',
    render: link ? render : undefined,
    ref: ref as Ref<HTMLElement>,
    props: {
      ...native,
      ...(link && href !== undefined ? { href } : {}),
      'data-mono': 'identity-line',
      'data-variant': variant,
      className: cx(line, lineGaps[variant], link && cx(lineLink, FOCUS), className),
      onClick: link
        ? (event: MouseEvent<HTMLElement>) => {
            // identity-line/moment: the click comes at the release, or at Enter.
            emit('press')
            onClick?.(event)
          }
        : undefined,
      children: content,
    },
  })
}
