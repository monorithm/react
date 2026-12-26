// A text that comes from Intl: a date, the name of a language, or the name of a country. The fields of dates, of languages,
// and of phone numbers use it.
import { type ComponentProps, type RefObject, useLayoutEffect, useRef } from 'react'

/**
 * In a hydration, React keeps the attributes of the server. A browser can have no data for a language, and its text is then in a
 * different one. Thus the element gets the language and the direction of its text, and its placeholder, before the first paint.
 */
export function useOwnAttributes(ref: RefObject<HTMLElement | null>, { lang, dir, placeholder }: Pick<ComponentProps<'input'>, 'lang' | 'dir' | 'placeholder'>): void {
  useLayoutEffect(() => {
    for (const [name, value] of Object.entries({ lang, dir, placeholder })) if (value) ref.current?.setAttribute(name, value)
  }, [ref, lang, dir, placeholder])
}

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
  useOwnAttributes(text, props)
  useLayoutEffect(() => {
    if (text.current && text.current.textContent !== children) text.current.textContent = children
  }, [children])
  return (
    <bdi {...props} ref={text} suppressHydrationWarning>
      {children}
    </bdi>
  )
}
