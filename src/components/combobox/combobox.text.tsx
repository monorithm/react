// A text that comes from Intl: a date, the name of a language, or the name of a country. The fields of dates, of languages,
// and of phone numbers use it.
import { type ComponentProps, useLayoutEffect, useRef } from 'react'

export interface LocaleTextProps extends Omit<ComponentProps<'bdi'>, 'children' | 'ref'> {
  children: string
}

/**
 * The data of a server and of a browser can be different, for example the space around a dash, or the name of a language that
 * the browser does not know. React then makes the full page again, and a control loses its focus and its text. Here, the page
 * of the server stays, and the text of the browser replaces the text of the server before the first paint.
 */
export function LocaleText({ children, ...props }: LocaleTextProps) {
  const text = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (text.current && text.current.textContent !== children) text.current.textContent = children
  }, [children])
  return (
    <bdi {...props} ref={text} suppressHydrationWarning>
      {children}
    </bdi>
  )
}
