// The minor unit of a currency. The system stores an amount as an integer of the minor unit, thus each browser and each
// server must use the same count of decimal digits. The data of a browser is not the same everywhere: for the Pakistani
// rupee, one browser gives 0 decimal digits and a different one gives 2. Thus the count comes from ISO 4217.

/** The currencies that do not have two decimal digits in ISO 4217. BYR is not active since 2016, for amounts of that time. */
const DIGITS = new Map<string, number>([
  ...['BIF', 'BYR', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'UYI', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'].map((code) => [code, 0] as const),
  ...['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND'].map((code) => [code, 3] as const),
  ...['CLF', 'UYW'].map((code) => [code, 4] as const),
])

/**
 * The count of decimal digits of a currency: 2 for EUR, 0 for JPY, and 3 for KWD. Give it to Intl.NumberFormat as
 * minimumFractionDigits and maximumFractionDigits: `minor / 10 ** minorDigits(currency)` is then the amount that it writes.
 */
export const minorDigits = (currency: string): number => DIGITS.get(currency.toUpperCase()) ?? 2
