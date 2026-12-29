/**
 * How transaction values are rendered for display — and, because free-text
 * search matches what the user can see, for searching too. Kept apart from
 * the grid so `filter.ts` can reach it without importing the component.
 */

/** Split an ISO date (YYYY-MM-DD) into its parts, or null if it isn't one. */
function isoParts(iso: string): { y: number; m: number; d: number } | null {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return null
  return { y, m, d }
}

/** An ISO date as the grid shows it: `M/D/YYYY`, no leading zeros. */
export function formatDate(iso: string): string {
  const p = isoParts(iso)
  if (!p) return iso
  return `${p.m}/${p.d}/${p.y}`
}

/**
 * An ISO date as `MM/DD/YYYY`, zero-padded.
 *
 * Search matches this as well as the unpadded form, so a query can be typed
 * either way: "12/8" finds the date as the grid prints it, while "08/20"
 * finds both 12/08/2026 and 08/20/2022.
 */
export function formatDatePadded(iso: string): string {
  const p = isoParts(iso)
  if (!p) return iso
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${pad(p.m)}/${pad(p.d)}/${p.y}`
}

/**
 * An amount as `$1443.32`, with any minus sign ahead of the dollar sign.
 *
 * Search matches this string directly, which is what lets a leading `$`
 * anchor a query to the start of the number: "3.3" finds both $1443.32 and
 * $3.30, while "$3.3" finds $3.39 but not $1443.32.
 */
export function formatAmount(n: number): string {
  const sign = n < 0 ? '-' : ''
  return `${sign}$${Math.abs(n).toFixed(2)}`
}
