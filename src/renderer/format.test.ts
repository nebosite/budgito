import { describe, expect, it } from 'vitest'
import { formatAmount, formatDate, formatDatePadded } from './format'

describe('formatDate', () => {
  it('prints an ISO date as M/D/YYYY without leading zeros', () => {
    expect(formatDate('2026-12-08')).toBe('12/8/2026')
    expect(formatDate('2022-08-20')).toBe('8/20/2022')
  })

  it('passes a string that is not an ISO date straight through', () => {
    expect(formatDate('')).toBe('')
    expect(formatDate('not a date')).toBe('not a date')
  })
})

describe('formatDatePadded', () => {
  it('zero-pads the month and day', () => {
    expect(formatDatePadded('2026-12-08')).toBe('12/08/2026')
    expect(formatDatePadded('2022-08-20')).toBe('08/20/2022')
    expect(formatDatePadded('2026-01-02')).toBe('01/02/2026')
  })

  it('passes a string that is not an ISO date straight through', () => {
    expect(formatDatePadded('garbage')).toBe('garbage')
  })
})

describe('formatAmount', () => {
  it('always shows two decimal places', () => {
    expect(formatAmount(3.3)).toBe('$3.30')
    expect(formatAmount(1800)).toBe('$1800.00')
    expect(formatAmount(1443.32)).toBe('$1443.32')
  })

  it('puts a minus sign ahead of the dollar sign', () => {
    expect(formatAmount(-54.21)).toBe('-$54.21')
  })

  it('renders zero without a sign', () => {
    expect(formatAmount(0)).toBe('$0.00')
  })
})
