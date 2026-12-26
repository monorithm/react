// One icon of the language as a React component: 1em, in the text color, decorative without a title.
import type { SVGProps } from 'react'
import { iconGrid } from './grid'

export interface IconData {
  name: string
  mirror: string
  path: string
  cut?: string
  rtlPath?: string
  fill?: boolean
}

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  /** The accessible name. Without it, the icon is decorative. */
  title?: string
}

export function createIcon(data: IconData) {
  function Icon({ title, className, ...rest }: IconProps) {
    const mirror = data.mirror === 'yes' ? 'rtl:-scale-x-100' : ''
    return (
      <svg
        viewBox={`0 0 ${iconGrid.size} ${iconGrid.size}`}
        width="1em"
        height="1em"
        fill="none"
        stroke="currentColor"
        strokeWidth={iconGrid.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        role={title ? 'img' : undefined}
        aria-hidden={title ? undefined : true}
        data-icon={data.name}
        className={[mirror, className].filter(Boolean).join(' ') || undefined}
        {...rest}
      >
        {title ? <title>{title}</title> : null}
        <path d={data.path} fill={data.fill ? 'currentColor' : undefined} className={data.rtlPath ? 'rtl:hidden' : undefined} />
        {data.rtlPath ? <path d={data.rtlPath} className="ltr:hidden" /> : null}
        {data.cut ? <path d={data.cut} stroke="var(--mono-icon-cut, var(--mono-color-role-surface))" strokeWidth={2} className="forced-colors:stroke-[Canvas]" /> : null}
      </svg>
    )
  }
  Icon.displayName = `Icon(${data.name})`
  return Icon
}
