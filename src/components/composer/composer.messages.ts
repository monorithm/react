// The texts of the Composer, in English. The app gives a translation in the prop messages.

export interface ComposerMessages {
  /** The name of the button. Tell what goes out, for example "Send the comment" (composer/role). */
  send: string
  /** The cause of the button that is not active, while the field has no text (composer/empty). */
  empty: string
  /** The activity while onSend is in progress (composer/sending). */
  sending: string
  /**
   * What assistive technology tells after the text is out. The field is empty then, and a user who does not see it must know
   * the cause. Use an empty text when the app tells it with more information, for example "Comment added. 15 comments."
   */
  sent: string
  /** What happened and the next step, when the promise of onSend rejects (composer/failure). */
  failed: string
  /** The counter for assistive technology. The numbers have the format of the locale (composer/limit). */
  counter: (count: string, limit: string) => string
  /** What assistive technology tells when the text becomes longer than the limit. It is also the cause of the button that is not active. */
  overLimit: (over: string, amount: number) => string
}

export const ENGLISH: ComposerMessages = {
  send: 'Send',
  empty: 'Write a text first',
  sending: 'Sending',
  sent: 'Sent',
  failed: 'Not sent. Try again.',
  counter: (count, limit) => `${count} of ${limit} characters`,
  overLimit: (over, amount) => `${over} ${amount === 1 ? 'character' : 'characters'} over the limit`,
}
