// The Text link of the language (contract: ir/contracts/text.json): a link in a text, or a link alone on its line. Base UI
// (useRender) gives the render prop for the link of the router. For an action on the same screen, use a Button.
import { useRender } from '@base-ui/react/use-render'
import type { AnchorHTMLAttributes, MouseEvent, ReactElement, ReactNode, Ref } from 'react'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { cx } from '@monorithm/react/lib/cx'
import { FOCUS } from '@monorithm/react/lib/row'
import { textLink, textLinkColors, textLinkPlaces, textLinkWords, textSizes, type TextVariant } from './text.variants'

interface CommonProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'className' | 'color' | 'href' | 'onClick' | 'style'> {
  /** The text of the link: the page that it opens, for example "Privacy policy". Not "here". */
  children: ReactNode
  /** Called at the press on the link. The moment press comes first (text/moment). */
  onClick?: (event: MouseEvent<HTMLElement>) => void
  /** The style of the type scale. A link in a text takes the style of the text. The default of a standalone link is body. */
  variant?: Extract<TextVariant, 'body' | 'small' | 'caption'>
  className?: string
  ref?: Ref<HTMLElement>
}

/** The page that the link opens. With no page, it is not a link: for an action on the same screen, use a Button. */
type PageProps =
  | { href: string; render?: ReactElement }
  | {
      href?: string
      /** The link of the router, for example `<NextLink href="/terms" />`. */
      render: ReactElement
    }

type PlaceProps =
  | { standalone?: boolean; color?: undefined }
  | {
      /** A link alone on its line, for example "View all": a target of the minimum size, with no underline (text/link-target). */
      standalone: true
      /** secondary: only for a link in a bar, for example "Help" (text/link-sign). The default is accent. */
      color?: 'accent' | 'secondary'
    }

export type TextLinkProps = CommonProps & PageProps & PlaceProps

export function TextLink({ children, href, render, onClick, standalone = false, color = 'accent', variant, className, ref, ...native }: TextLinkProps) {
  const emit = useMoment('text')
  const style = variant ?? (standalone ? 'body' : undefined)
  return useRender({
    defaultTagName: 'a',
    render,
    ref: ref as Ref<HTMLElement>,
    props: {
      ...native,
      ...(href === undefined ? {} : { href }),
      'data-mono': 'text',
      'data-part': 'link',
      className: cx(textLink, textLinkColors[color], textLinkPlaces[standalone ? 'standalone' : 'inline'], style && textSizes[style], FOCUS, className),
      onClick: (event: MouseEvent<HTMLElement>) => {
        // text/moment: the click comes at the release, or at Enter.
        emit('press')
        onClick?.(event)
      },
      children: standalone ? <span className={textLinkWords}>{children}</span> : children,
    },
  })
}
