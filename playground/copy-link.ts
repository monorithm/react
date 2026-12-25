// The action Share of the sample screens: it copies the address of the page.

/** Copies the address of the page. The answer is the toast that tells the result: a browser can refuse the copy. */
export async function copyLink(): Promise<{ tone: 'success' | 'danger'; title: string; text?: string }> {
  try {
    await navigator.clipboard.writeText(location.href)
    return { tone: 'success', title: 'Link copied' }
  } catch {
    return { tone: 'danger', title: 'The link was not copied', text: 'The browser did not permit it.' }
  }
}
