import type { TransactionRecord } from '../shared/types'
import { effectiveValue } from '../shared/records'

/**
 * Matching and ordering for the category picker dropdowns.
 *
 * Matching is deliberately forgiving, so a half-typed or mistyped name still
 * finds its category: "Housoer" matches "Household - Other" because every
 * character the user typed appears, in order, once case, spaces, and
 * punctuation are set aside.
 *
 * Being that loose means a query can match a lot, so candidates are grouped
 * into tiers by how literal the match is. A loose character-by-character hit
 * can never outrank a real substring hit, and within a tier the caller's own
 * order is preserved — the grid hands categories over sorted by how often the
 * user actually uses them, so the habitual answer is the default.
 */

/** How literally a candidate matched the query, most literal first. */
export type MatchTier = 'exact' | 'prefix' | 'substring' | 'subsequence'

const TIER_ORDER: MatchTier[] = ['exact', 'prefix', 'substring', 'subsequence']

/**
 * Fold a string down to the form matching compares: lowercase, with every
 * space and punctuation mark dropped. "Household - Other", "household other",
 * and "HouseholdOther" are all the same text as far as the picker cares.
 */
export function foldForMatch(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

/** Whether every character of `query` appears in `text`, in order. */
function isSubsequence(text: string, query: string): boolean {
  let qi = 0
  for (let i = 0; i < text.length && qi < query.length; i++) {
    if (text[i] === query[qi]) qi++
  }
  return qi === query.length
}

/**
 * How `candidate` matches `query`, or null when it does not match at all. An
 * empty query matches everything, at the loosest tier.
 */
export function matchTier(candidate: string, query: string): MatchTier | null {
  const q = foldForMatch(query)
  if (q === '') return 'subsequence'
  const c = foldForMatch(candidate)
  if (c === q) return 'exact'
  if (c.startsWith(q)) return 'prefix'
  if (c.includes(q)) return 'substring'
  return isSubsequence(c, q) ? 'subsequence' : null
}

/**
 * The categories matching `query`, best match first.
 *
 * Ties within a match tier keep the order they arrived in, so the caller
 * decides what "equally good" means — pass `sortByUsage`'s output to put the
 * most-used category at the top.
 */
export function rankCategories(
  categories: readonly string[],
  query: string,
): string[] {
  const matched: { category: string; tier: number; position: number }[] = []
  categories.forEach((category, position) => {
    const tier = matchTier(category, query)
    if (tier === null) return
    matched.push({ category, tier: TIER_ORDER.indexOf(tier), position })
  })
  matched.sort((a, b) => a.tier - b.tier || a.position - b.position)
  return matched.map((m) => m.category)
}

/**
 * `categories` reordered so the ones the user picks most often come first,
 * ties broken alphabetically.
 *
 * Counting folds the category name, so casing and punctuation drift between a
 * record's value and the configured category still count as the same thing.
 * Ignored records don't count: a category only used by hidden transfers is not
 * one the user is reaching for.
 */
export function sortByUsage(
  categories: readonly string[],
  records: readonly TransactionRecord[],
): string[] {
  const uses = new Map<string, number>()
  for (const record of records) {
    if (record.ignored) continue
    const value = effectiveValue(record, 'category')
    if (typeof value !== 'string') continue
    const key = foldForMatch(value)
    if (key === '') continue
    uses.set(key, (uses.get(key) ?? 0) + 1)
  }
  return [...categories].sort((a, b) => {
    const diff = (uses.get(foldForMatch(b)) ?? 0) - (uses.get(foldForMatch(a)) ?? 0)
    if (diff !== 0) return diff
    return a.toLowerCase().localeCompare(b.toLowerCase())
  })
}
