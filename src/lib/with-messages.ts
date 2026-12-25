// The texts of a component that has the prop messages.

/**
 * The texts of the app, and the default for each text that the app does not give. A text with the value undefined, for example
 * a translation that is missing, also gets the default.
 */
export function withMessages<T extends object>(defaults: T, messages: Partial<T> | undefined): T {
  const texts = { ...defaults }
  for (const name in messages) {
    const text = messages[name]
    if (text !== undefined) texts[name] = text
  }
  return texts
}
