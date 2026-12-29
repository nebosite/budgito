import { describe, expect, it } from 'vitest'
import type { OriginalTransaction, TransactionRecord } from '../shared/types'
import { amountInRange, dateInRange, recordMatchesFilter } from './filter'

function rec(
  original: Partial<OriginalTransaction>,
  overrides: Partial<OriginalTransaction> = {},
): TransactionRecord {
  const base: OriginalTransaction = {
    date: '2021-01-01',
    merchant: '',
    category: '',
    account: '',
    originalStatement: '',
    notes: '',
    amount: 0,
    tags: '',
  }
  return { key: JSON.stringify(original), original: { ...base, ...original }, overrides, ignored: false }
}

const FIELDS: (keyof OriginalTransaction)[] = ['merchant', 'category', 'account', 'notes']

describe('recordMatchesFilter', () => {
  it('matches every record on a blank query', () => {
    expect(recordMatchesFilter(rec({ merchant: 'Costco' }), '', FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ merchant: 'Costco' }), '   ', FIELDS)).toBe(true)
  })

  it('matches case-insensitively', () => {
    expect(recordMatchesFilter(rec({ merchant: 'Costco' }), 'COSTCO', FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ merchant: 'Costco' }), 'cost', FIELDS)).toBe(true)
  })

  it('matches a substring anywhere in a field', () => {
    expect(recordMatchesFilter(rec({ notes: 'gift for mom' }), 'for', FIELDS)).toBe(true)
  })

  it('returns false when no field contains the query', () => {
    expect(recordMatchesFilter(rec({ merchant: 'Costco' }), 'walmart', FIELDS)).toBe(false)
  })

  it('matches across any of the given fields', () => {
    expect(recordMatchesFilter(rec({ category: 'Groceries' }), 'groc', FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ account: 'Chase Checking' }), 'chase', FIELDS)).toBe(true)
  })

  it('uses the overridden value when one is present', () => {
    const r = rec({ merchant: 'AMZN MKTP' }, { merchant: 'Amazon' })
    expect(recordMatchesFilter(r, 'Amazon', FIELDS)).toBe(true)
    expect(recordMatchesFilter(r, 'mktp', FIELDS)).toBe(false)
  })

  it('only searches the fields it is given', () => {
    const r = rec({ tags: 'Alice' })
    expect(recordMatchesFilter(r, 'alice', FIELDS)).toBe(false)
    expect(recordMatchesFilter(r, 'alice', ['tags'])).toBe(true)
  })
})

describe('amountInRange', () => {
  it('matches everything when both bounds are null', () => {
    expect(amountInRange(rec({ amount: -50 }), null, null)).toBe(true)
  })

  it('respects an inclusive lower bound', () => {
    expect(amountInRange(rec({ amount: 10 }), 10, null)).toBe(true)
    expect(amountInRange(rec({ amount: 9.99 }), 10, null)).toBe(false)
  })

  it('respects an inclusive upper bound', () => {
    expect(amountInRange(rec({ amount: 10 }), null, 10)).toBe(true)
    expect(amountInRange(rec({ amount: 10.01 }), null, 10)).toBe(false)
  })

  it('handles negative ranges', () => {
    expect(amountInRange(rec({ amount: -25 }), -100, 0)).toBe(true)
    expect(amountInRange(rec({ amount: 5 }), -100, 0)).toBe(false)
  })

  it('uses the overridden amount when present', () => {
    expect(amountInRange(rec({ amount: 500 }, { amount: 5 }), 0, 10)).toBe(true)
  })
})

describe('dateInRange', () => {
  it('matches everything when both bounds are null', () => {
    expect(dateInRange(rec({ date: '2021-06-15' }), null, null)).toBe(true)
  })

  it('respects an inclusive from bound', () => {
    expect(dateInRange(rec({ date: '2021-06-15' }), '2021-06-15', null)).toBe(true)
    expect(dateInRange(rec({ date: '2021-06-14' }), '2021-06-15', null)).toBe(false)
  })

  it('respects an inclusive to bound', () => {
    expect(dateInRange(rec({ date: '2021-06-15' }), null, '2021-06-15')).toBe(true)
    expect(dateInRange(rec({ date: '2021-06-16' }), null, '2021-06-15')).toBe(false)
  })

  it('uses the overridden date when present', () => {
    expect(dateInRange(rec({ date: '2025-01-01' }, { date: '2021-06-15' }), '2021-01-01', '2021-12-31')).toBe(true)
  })
})

// The free-text box searches dates and amounts as the grid prints them, not
// as they are stored. These are the cases that drove the behavior.
const DATE_FIELDS: (keyof OriginalTransaction)[] = ['date']
const AMOUNT_FIELDS: (keyof OriginalTransaction)[] = ['amount']

describe('recordMatchesFilter on dates', () => {
  it("matches 12/08/2026 on '08/20' via the zero-padded form", () => {
    expect(recordMatchesFilter(rec({ date: '2026-12-08' }), '08/20', DATE_FIELDS)).toBe(true)
  })

  it("matches 08/20/2022 on '08/20'", () => {
    expect(recordMatchesFilter(rec({ date: '2022-08-20' }), '08/20', DATE_FIELDS)).toBe(true)
  })

  it('matches the unpadded form the grid actually displays', () => {
    expect(recordMatchesFilter(rec({ date: '2026-12-08' }), '12/8', DATE_FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ date: '2026-12-08' }), '12/8/2026', DATE_FIELDS)).toBe(true)
  })

  it('matches a full padded date', () => {
    expect(recordMatchesFilter(rec({ date: '2022-08-20' }), '08/20/2022', DATE_FIELDS)).toBe(true)
  })

  it('matches on the year alone', () => {
    expect(recordMatchesFilter(rec({ date: '2022-08-20' }), '2022', DATE_FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ date: '2026-12-08' }), '2022', DATE_FIELDS)).toBe(false)
  })

  it('does not match an unrelated date', () => {
    expect(recordMatchesFilter(rec({ date: '2026-12-08' }), '09/14', DATE_FIELDS)).toBe(false)
  })

  it('uses the overridden date', () => {
    const r = rec({ date: '2026-12-08' }, { date: '2022-08-20' })
    expect(recordMatchesFilter(r, '08/20/2022', DATE_FIELDS)).toBe(true)
    expect(recordMatchesFilter(r, '12/08/2026', DATE_FIELDS)).toBe(false)
  })
})

describe('recordMatchesFilter on amounts', () => {
  it("matches both $1443.32 and $3.30 on '3.3'", () => {
    expect(recordMatchesFilter(rec({ amount: 1443.32 }), '3.3', AMOUNT_FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ amount: 3.3 }), '3.3', AMOUNT_FIELDS)).toBe(true)
  })

  it("'$3.3' matches $3.39 but not $1443.32", () => {
    expect(recordMatchesFilter(rec({ amount: 3.39 }), '$3.3', AMOUNT_FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ amount: 1443.32 }), '$3.3', AMOUNT_FIELDS)).toBe(false)
  })

  it('anchors the same way for negative amounts, where the sign leads', () => {
    expect(recordMatchesFilter(rec({ amount: -3.39 }), '$3.3', AMOUNT_FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ amount: -1443.32 }), '$3.3', AMOUNT_FIELDS)).toBe(false)
    expect(recordMatchesFilter(rec({ amount: -1443.32 }), '3.3', AMOUNT_FIELDS)).toBe(true)
  })

  it('matches a whole-dollar amount typed without cents', () => {
    expect(recordMatchesFilter(rec({ amount: -1800 }), '1800', AMOUNT_FIELDS)).toBe(true)
    expect(recordMatchesFilter(rec({ amount: -1800 }), '$1800.00', AMOUNT_FIELDS)).toBe(true)
  })

  it('does not match an unrelated amount', () => {
    expect(recordMatchesFilter(rec({ amount: -54.21 }), '3.3', AMOUNT_FIELDS)).toBe(false)
  })

  it('uses the overridden amount', () => {
    const r = rec({ amount: -54.21 }, { amount: -3.3 })
    expect(recordMatchesFilter(r, '$3.30', AMOUNT_FIELDS)).toBe(true)
    expect(recordMatchesFilter(r, '54.21', AMOUNT_FIELDS)).toBe(false)
  })
})

describe('recordMatchesFilter across every searched field', () => {
  const ALL: (keyof OriginalTransaction)[] = [
    'account',
    'merchant',
    'category',
    'originalStatement',
    'notes',
    'tags',
    'date',
    'amount',
  ]

  it('still matches text fields once dates and amounts are in the list', () => {
    expect(recordMatchesFilter(rec({ merchant: 'Costco' }), 'costco', ALL)).toBe(true)
  })

  it('finds a transaction by its date or its amount', () => {
    const r = rec({ merchant: 'Costco', date: '2026-12-08', amount: -212.44 })
    expect(recordMatchesFilter(r, '12/08/2026', ALL)).toBe(true)
    expect(recordMatchesFilter(r, '212.44', ALL)).toBe(true)
    expect(recordMatchesFilter(r, 'walmart', ALL)).toBe(false)
  })
})
