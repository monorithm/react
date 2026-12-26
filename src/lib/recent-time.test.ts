// The tests of the text of a recent time (contract: notification-list/recent-time).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isClientModule } from '../../tsdown.config'
import source from './recent-time.ts?raw'
import { formatRecentTime, type RecentTimeOptions } from './recent-time'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/** The text in British English and in UTC. Each time is a text in ISO 8601. */
const at = (now: string, time: string, options: RecentTimeOptions = {}) => formatRecentTime(time, { locale: 'en-GB', timeZone: 'UTC', now: new Date(now), ...options })
const evening = '2026-11-15T18:00Z'
/** The text for a difference in milliseconds, in the evening of 15 November. */
const ago = (age: number, options?: RecentTimeOptions) => at(evening, new Date(Date.parse(evening) - age).toISOString(), options)

afterEach(() => vi.restoreAllMocks())

describe('formatRecentTime', () => {
  it('notification-list/recent-time: less than 1 minute is now, and less than 60 minutes are full minutes', () => {
    expect([0, 59_999, MINUTE, 2 * MINUTE - 1, 59 * MINUTE, HOUR - 1].map((age) => ago(age))).toEqual([
      'Now', 'Now', '1 minute ago', '1 minute ago', '59 minutes ago', '59 minutes ago',
    ])
  })

  it('notification-list/recent-time: from 60 minutes, the same calendar day has full hours, and the day before is yesterday', () => {
    expect([HOUR, 2 * HOUR - 1, 18 * HOUR, 18 * HOUR + 1].map((age) => ago(age))).toEqual(['1 hour ago', '1 hour ago', '18 hours ago', 'Yesterday'])
    // Less than 60 minutes stay minutes, also after midnight.
    expect(at('2026-11-15T00:10Z', '2026-11-14T23:50Z')).toBe('20 minutes ago')
    expect(at('2026-11-15T00:10Z', '2026-11-14T23:05Z')).toBe('Yesterday')
  })

  it('notification-list/recent-time: at midnight in the time zone of the user, the text of the same event changes', () => {
    // 15:00 in UTC is midnight in Tokyo. The event is at 13:30 in UTC.
    const texts = (now: string) => ['Asia/Tokyo', 'UTC'].map((timeZone) => at(now, '2026-11-15T13:30Z', { timeZone }))
    expect(texts('2026-11-15T14:59:59.999Z')).toEqual(['1 hour ago', '1 hour ago'])
    expect(texts('2026-11-15T15:00Z')).toEqual(['Yesterday', '1 hour ago'])
    expect(texts('2026-11-16T14:59Z')).toEqual(['Yesterday', 'Yesterday'])
    expect(texts('2026-11-16T15:00Z')).toEqual(['2 days ago', 'Yesterday'])
    // 18:00 in UTC is 03:00 of the next day in Tokyo, and 13:00 in New York.
    const days = (time: string) => ['UTC', 'Asia/Tokyo', 'America/New_York'].map((timeZone) => at(evening, time, { timeZone }))
    expect(days('2026-11-15T04:59Z')).toEqual(['13 hours ago', 'Yesterday', 'Yesterday'])
    expect(days('2026-11-08T16:00Z')).toEqual(['8 Nov', '9 Nov', '8 Nov'])
  })

  it('notification-list/recent-time: less than 7 calendar days are days, and after that the date shows', () => {
    expect(['2026-11-13T23:59Z', '2026-11-09T00:00Z', '2026-11-08T23:59Z', '2026-01-02T12:00Z'].map((time) => at(evening, time))).toEqual([
      '2 days ago', '6 days ago', '8 Nov', '2 Jan',
    ])
  })

  it('notification-list/recent-time: the year shows only when it is not the current year in the time zone, in the calendar of the locale', () => {
    expect(at('2027-01-05T12:00Z', '2027-01-01T00:00Z')).toBe('4 days ago')
    expect(at('2027-01-05T12:00Z', '2026-12-31T23:59Z')).toBe('5 days ago')
    expect(at('2027-01-15T12:00Z', '2027-01-01T00:00Z')).toBe('1 Jan')
    expect(at('2027-01-15T12:00Z', '2026-12-31T23:59Z')).toBe('31 Dec 2026')
    // In Tokyo, the new year started, and the event of 23:59 in UTC is in the new year.
    expect(at('2026-12-31T20:00Z', '2026-12-20T12:00Z')).toBe('20 Dec')
    expect(at('2026-12-31T20:00Z', '2026-12-20T12:00Z', { timeZone: 'Asia/Tokyo' })).toBe('20 Dec 2026')
    expect(at('2027-01-15T12:00Z', '2026-12-31T23:59Z', { timeZone: 'Asia/Tokyo' })).toBe('1 Jan')
    // The Persian year 1405 starts on 21 March 2026. The digits of the year are Persian.
    const persian = { locale: 'fa' }
    expect(at('2026-04-05T12:00Z', '2026-03-10T12:00Z', persian)).toContain('\u06f1\u06f4\u06f0\u06f4')
    expect(at('2027-01-15T12:00Z', '2026-12-20T12:00Z', persian)).not.toContain('\u06f1\u06f4\u06f0\u06f5')
  })

  it('notification-list/recent-time: a day of 23 or of 25 hours is one calendar day', () => {
    // In Paris, 29 March 2026 has 23 hours, and 25 October 2026 has 25 hours.
    const paris = { timeZone: 'Europe/Paris' }
    expect(at('2026-03-30T00:30+02:00', '2026-03-28T23:30+01:00', paris)).toBe('2 days ago')
    expect(at('2026-03-30T12:00+02:00', '2026-03-23T12:00+01:00', paris)).toBe('23 Mar')
    expect(at('2026-10-25T23:30+01:00', '2026-10-25T00:00+02:00', paris)).toBe('24 hours ago')
    expect(at('2026-10-26T00:00+01:00', '2026-10-25T00:00+02:00', paris)).toBe('Yesterday')
  })

  it('notification-list/recent-time: an event that is less than one hour later than now shows as now, and a later one as its date', () => {
    expect([-1, -59_999, -MINUTE, 1 - HOUR].map((age) => ago(age))).toEqual(['Now', 'Now', 'Now', 'Now'])
    expect([-HOUR, -72 * HOUR].map((age) => ago(age))).toEqual(['15 Nov', '18 Nov'])
    expect(at('2025-11-15T18:00Z', evening)).toBe('15 Nov 2026')
  })

  it('notification-list/recent-time: the words, the digits, and the sequence are those of the language', () => {
    const texts = (locale: Intl.LocalesArgument) => [0, 5 * MINUTE, 3 * HOUR, DAY, 6 * DAY, 13 * DAY].map((age) => ago(age, { locale }))
    expect(texts('en-US')).toEqual(['Now', '5 minutes ago', '3 hours ago', 'Yesterday', '6 days ago', 'Nov 2'])
    expect(texts('fr')).toEqual(['Maintenant', 'Il y a 5 minutes', 'Il y a 3 heures', 'Hier', 'Il y a 6 jours', '2 nov.'])
    expect(texts(new Intl.Locale('de'))).toEqual(['Jetzt', 'Vor 5 Minuten', 'Vor 3 Stunden', 'Gestern', 'Vor 6 Tagen', '2. Nov.'])
    // Arabic: the digits of Egypt.
    expect(texts(['ar-EG', 'en'])).toEqual([
      '\u0627\u0644\u0622\u0646',
      '\u0642\u0628\u0644 \u0665 \u062f\u0642\u0627\u0626\u0642',
      '\u0642\u0628\u0644 \u0663 \u0633\u0627\u0639\u0627\u062a',
      '\u0623\u0645\u0633',
      '\u0642\u0628\u0644 \u0666 \u0623\u064a\u0627\u0645',
      '\u0662 \u0646\u0648\u0641\u0645\u0628\u0631',
    ])
    expect(texts('he')).toEqual([
      '\u05e2\u05db\u05e9\u05d9\u05d5',
      '\u05dc\u05e4\u05e0\u05d9 5 \u05d3\u05e7\u05d5\u05ea',
      '\u05dc\u05e4\u05e0\u05d9 3 \u05e9\u05e2\u05d5\u05ea',
      '\u05d0\u05ea\u05de\u05d5\u05dc',
      '\u05dc\u05e4\u05e0\u05d9 6 \u05d9\u05de\u05d9\u05dd',
      '2 \u05d1\u05e0\u05d5\u05d1\u05f3',
    ])
    expect(texts('hi')).toEqual([
      '\u0905\u092c',
      '5 \u092e\u093f\u0928\u091f \u092a\u0939\u0932\u0947',
      '3 \u0918\u0902\u091f\u0947 \u092a\u0939\u0932\u0947',
      '\u0915\u0932',
      '6 \u0926\u093f\u0928 \u092a\u0939\u0932\u0947',
      '2 \u0928\u0935\u0970',
    ])
  })

  it('notification-list/recent-time: the first letter is a capital of the language, in a script that has a capital there', () => {
    // The i of Azerbaijani keeps its dot.
    expect(ago(0, { locale: 'az' })).toBe('\u0130ndi')
    // Georgian has capitals only for a text of capitals.
    expect(ago(0, { locale: 'ka' })).toBe('\u10d0\u10ee\u10da\u10d0')
    expect(ago(5 * MINUTE, { locale: 'ja' })).toBe('5 \u5206\u524d')
    // Some versions of the platform write a mark of the direction at the start.
    vi.spyOn(Intl.RelativeTimeFormat.prototype, 'format').mockReturnValue('\u200fyesterday')
    expect(ago(0)).toBe('\u200fYesterday')
  })

  it('notification-list/recent-time: a value with only a day has no hours, and it is the same calendar day in each time zone', () => {
    const texts = (now: string, day: string) => ['America/Los_Angeles', 'UTC', 'Asia/Tokyo'].map((timeZone) => at(now, day, { timeZone }))
    // 18:00 in UTC is 10:00 in Los Angeles, and 03:00 of the next day in Tokyo.
    expect(texts(evening, '2026-11-15')).toEqual(['Today', 'Today', 'Yesterday'])
    expect(texts(evening, '2026-11-14')).toEqual(['Yesterday', 'Yesterday', '2 days ago'])
    expect(texts(evening, '2026-11-09')).toEqual(['6 days ago', '6 days ago', '9 Nov'])
    expect(texts(evening, '2026-11-08')).toEqual(['8 Nov', '8 Nov', '8 Nov'])
    expect(texts(evening, '2026-11-16')).toEqual(['16 Nov', '16 Nov', 'Today'])
    // At midnight in UTC also: the value does not tell a time.
    expect(texts('2026-11-15T00:00Z', '2026-11-15')).toEqual(['15 Nov', 'Today', 'Today'])
    // The date and its year do not move to the day before.
    expect(texts(evening, '2026-01-01')).toEqual(['1 Jan', '1 Jan', '1 Jan'])
    expect(texts(evening, '2025-12-31')).toEqual(['31 Dec 2025', '31 Dec 2025', '31 Dec 2025'])
    expect(at(evening, '2026-11-15', { locale: 'fr' })).toBe('Aujourd\u2019hui')
  })

  it('the texts of a list use the same formatters, and a new time zone of the runtime counts after one minute', () => {
    const own = process.env.TZ
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse(evening))
    const text = () => formatRecentTime('2026-11-14T14:30Z', { locale: 'en-GB' })
    try {
      process.env.TZ = 'UTC'
      expect(text()).toBe('Yesterday')
      const formats = [vi.spyOn(Intl, 'DateTimeFormat'), vi.spyOn(Intl, 'RelativeTimeFormat')]
      expect([text(), text()]).toEqual(['Yesterday', 'Yesterday'])
      expect(formats.map((format) => format.mock.calls.length)).toEqual([0, 0])
      for (const format of formats) format.mockRestore()
      // In Tokyo, the event is on 14 November, and 18:01 in UTC is 16 November.
      process.env.TZ = 'Asia/Tokyo'
      clock.mockReturnValue(Date.parse(evening) + MINUTE)
      expect(text()).toBe('2 days ago')
    } finally {
      if (own === undefined) delete process.env.TZ
      else process.env.TZ = own
    }
  })

  it('a value that is not a date gives an empty text, and the console tells it', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect([formatRecentTime('soon'), formatRecentTime(''), formatRecentTime(Number.NaN), formatRecentTime(new Date('soon')), formatRecentTime(0, { now: Number.NaN })]).toEqual(['', '', '', '', ''])
    expect(error).toHaveBeenCalledTimes(5)
  })

  it('a Date, a time in milliseconds, and a text in ISO 8601 give the same text, and the defaults come from the runtime', () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-15T18:05Z'))
    const options = { locale: 'en-GB', timeZone: 'UTC' }
    expect([evening, new Date(evening), Date.parse(evening)].map((time) => formatRecentTime(time, options))).toEqual(['5 minutes ago', '5 minutes ago', '5 minutes ago'])
    const { locale, timeZone } = new Intl.DateTimeFormat().resolvedOptions()
    for (const time of [evening, '2026-11-14T23:00Z', '2026-10-02T00:30Z']) expect(formatRecentTime(time)).toBe(formatRecentTime(time, { locale, timeZone }))
  })

  it('a server and a browser with different time zones write the same text from the same options, and the module runs on a server', () => {
    const own = process.env.TZ
    const times = ['2026-11-15T17:55Z', '2026-11-15T01:00Z', '2026-11-14T12:00Z', '2025-12-31T23:30Z']
    const texts = (zone: string) => {
      process.env.TZ = zone
      // The runtime has the new time zone.
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone)
      return times.map((time) => at(evening, time, { timeZone: 'Europe/Paris' }))
    }
    try {
      expect(texts('Pacific/Kiritimati')).toEqual(['5 minutes ago', '17 hours ago', 'Yesterday', '1 Jan'])
      expect(texts('America/Los_Angeles')).toEqual(['5 minutes ago', '17 hours ago', 'Yesterday', '1 Jan'])
    } finally {
      if (own === undefined) delete process.env.TZ
      else process.env.TZ = own
    }
    // The build then writes no 'use client' in the file. A comment with a call of a hook also changes this.
    expect(isClientModule(source)).toBe(false)
  })
})
