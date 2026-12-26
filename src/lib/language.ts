// The script and the direction of a language, from its tag. The data comes from Intl.Locale, thus it is the same on a server and
// in a browser.

/**
 * The scripts of a language tag that have the letters of more than one script in Unicode, or that have a different name there. A
 * style of a script also has its own code, for example Aran for the Nastaliq style of Arabic ("ur-Aran").
 */
const LETTERS: Record<string, string> = {
  Aran: 'Arab',
  Cyrs: 'Cyrl',
  Hanb: 'Hani Bopo',
  Hans: 'Hani',
  Hant: 'Hani',
  Hrkt: 'Hira Kana',
  Jpan: 'Hani Hira Kana',
  Kore: 'Hang Hani',
  Latf: 'Latn',
  Latg: 'Latn',
  Syre: 'Syrc',
  Syrj: 'Syrc',
  Syrn: 'Syrc',
}
const RIGHT_TO_LEFT = ['Adlm', 'Arab', 'Hebr', 'Mand', 'Mend', 'Nkoo', 'Rohg', 'Samr', 'Syrc', 'Thaa']

interface Language {
  direction: 'ltr' | 'rtl' | undefined
  /** A letter of the script. */
  letter: RegExp
}

function read(language: string): Language {
  try {
    // "Arab" for "ar" and for "pa-PK".
    const { script } = new Intl.Locale(language).maximize()
    if (!script) throw new RangeError(language)
    const names = (LETTERS[script] ?? script).split(' ')
    const scripts = names.map((name) => `\\p{Script=${name}}`)
    return { direction: names.some((name) => RIGHT_TO_LEFT.includes(name)) ? 'rtl' : 'ltr', letter: new RegExp(`(?=\\p{L})[${scripts.join('')}]`, 'u') }
  } catch {
    // A tag that is not correct, or a script that the platform does not know.
    return { direction: undefined, letter: /\p{L}/u }
  }
}

const known = new Map<string, Language>()
function languageOf(tag: string): Language {
  const language = known.get(tag) ?? read(tag)
  known.set(tag, language)
  return language
}

/** The direction of a language, or undefined for no language and for a tag that is not correct. */
export const languageDirection = (tag: string | undefined): 'ltr' | 'rtl' | undefined => (tag === undefined ? undefined : languageOf(tag).direction)

/** True for a text with a letter of the script of the language. A number has none, and a text in Arabic is not in Japanese. */
export const isInScriptOf = (tag: string, text: string): boolean => languageOf(tag).letter.test(text)
