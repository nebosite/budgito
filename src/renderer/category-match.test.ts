import { describe, expect, it } from 'vitest'
import type { TransactionRecord } from '../shared/types'
import { foldForMatch, matchTier, rankCategories, sortByUsage } from './category-match'

function makeRecord(
  category: string,
  opts: { ignored?: boolean; override?: string } = {},
): TransactionRecord {
  return {
    key: `${category}-${Math.random()}`,
    original: {
      date: '2026-01-01',
      merchant: 'M',
      category,
      account: 'A',
      originalStatement: '',
      notes: '',
      amount: -1,
      tags: '',
    },
    overrides: opts.override === undefined ? {} : { category: opts.override },
    ignored: opts.ignored ?? false,
  }
}

describe('foldForMatch', () => {
  it('lowercases and drops spaces and punctuation', () => {
    expect(foldForMatch('Household - Other')).toBe('householdother')
  })

  it('folds differently-punctuated spellings to the same text', () => {
    expect(foldForMatch('Gas/Fuel')).toBe(foldForMatch('gas fuel'))
    expect(foldForMatch('Food & Drink')).toBe('fooddrink')
  })

  it('keeps digits', () => {
    expect(foldForMatch('401k Contributions')).toBe('401kcontributions')
  })
})

describe('matchTier', () => {
  it('reports an exact match ignoring case and punctuation', () => {
    expect(matchTier('Household - Other', 'household other')).toBe('exact')
  })

  it('reports a prefix match', () => {
    expect(matchTier('Household - Other', 'house')).toBe('prefix')
  })

  it('reports a substring match', () => {
    expect(matchTier('Household - Other', 'hold')).toBe('substring')
  })

  it('reports a subsequence match for a mistyped query', () => {
    expect(matchTier('Household - Other', 'Housoer')).toBe('subsequence')
  })

  it('returns null when a character is missing entirely', () => {
    expect(matchTier('Household - Other', 'zebra')).toBeNull()
  })

  it('returns null when the characters are present but out of order', () => {
    expect(matchTier('Household - Other', 'rehto')).toBeNull()
  })

  it('matches everything on an empty query', () => {
    expect(matchTier('Anything', '')).toBe('subsequence')
    expect(matchTier('Anything', '   ')).toBe('subsequence')
  })
})

describe('rankCategories', () => {
  it('finds a category from a mistyped query', () => {
    expect(rankCategories(['Groceries', 'Household - Other'], 'Housoer')).toEqual([
      'Household - Other',
    ])
  })

  it('ranks literal matches above loose ones', () => {
    const result = rankCategories(
      ['Home Repair', 'Household - Other', 'Hobbies'],
      'hou',
    )
    // 'Household - Other' is a prefix match; the others only match loosely.
    expect(result[0]).toBe('Household - Other')
  })

  it('puts an exact match first even when others also match', () => {
    const result = rankCategories(['Gasoline', 'Gas', 'Groceries & Snacks'], 'gas')
    expect(result[0]).toBe('Gas')
    expect(result[1]).toBe('Gasoline')
  })

  it('keeps the incoming order among equally good matches', () => {
    expect(rankCategories(['Zebra Care', 'Zoo Trips'], 'z')).toEqual([
      'Zebra Care',
      'Zoo Trips',
    ])
    expect(rankCategories(['Zoo Trips', 'Zebra Care'], 'z')).toEqual([
      'Zoo Trips',
      'Zebra Care',
    ])
  })

  it('returns every category, in the given order, for an empty query', () => {
    expect(rankCategories(['B', 'A', 'C'], '')).toEqual(['B', 'A', 'C'])
  })

  it('drops categories that do not match at all', () => {
    expect(rankCategories(['Rent', 'Groceries'], 'xyz')).toEqual([])
  })
})

describe('sortByUsage', () => {
  it('puts the most-used category first', () => {
    const records = [
      makeRecord('Groceries'),
      makeRecord('Groceries'),
      makeRecord('Rent'),
    ]
    expect(sortByUsage(['Rent', 'Groceries'], records)).toEqual(['Groceries', 'Rent'])
  })

  it('breaks ties alphabetically', () => {
    const records = [makeRecord('Beta'), makeRecord('Alpha')]
    expect(sortByUsage(['Beta', 'Alpha'], records)).toEqual(['Alpha', 'Beta'])
  })

  it('sorts unused categories last, alphabetically', () => {
    const records = [makeRecord('Rent')]
    expect(sortByUsage(['Zebra', 'Apples', 'Rent'], records)).toEqual([
      'Rent',
      'Apples',
      'Zebra',
    ])
  })

  it('counts the override, not the original, when a category is overridden', () => {
    const records = [
      makeRecord('Rent', { override: 'Groceries' }),
      makeRecord('Groceries'),
      makeRecord('Rent'),
    ]
    expect(sortByUsage(['Rent', 'Groceries'], records)).toEqual(['Groceries', 'Rent'])
  })

  it('ignores records that are marked ignored', () => {
    const records = [
      makeRecord('Transfers', { ignored: true }),
      makeRecord('Transfers', { ignored: true }),
      makeRecord('Rent'),
    ]
    expect(sortByUsage(['Transfers', 'Rent'], records)).toEqual(['Rent', 'Transfers'])
  })

  it('counts records whose spelling differs only in case or punctuation', () => {
    const records = [makeRecord('household - other'), makeRecord('Household Other')]
    expect(sortByUsage(['Groceries', 'Household - Other'], records)).toEqual([
      'Household - Other',
      'Groceries',
    ])
  })

  it('leaves the input array untouched', () => {
    const input = ['Rent', 'Groceries']
    sortByUsage(input, [makeRecord('Groceries')])
    expect(input).toEqual(['Rent', 'Groceries'])
  })
})
