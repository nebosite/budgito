// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { OriginalTransaction, TransactionRecord } from '../shared/types'
import { canonicalRecordKey } from '../shared/records'
import { Grid } from './grid'

function rec(partial: Partial<OriginalTransaction>, ignored = false): TransactionRecord {
  const original: OriginalTransaction = {
    date: '2026-05-08',
    merchant: '',
    category: '',
    account: 'Chase',
    originalStatement: '',
    notes: '',
    amount: -1,
    tags: '',
    ...partial,
  }
  return { key: canonicalRecordKey(original), original, overrides: {}, ignored }
}

function commonProps() {
  return {
    categories: [],
    active: true,
    resortKey: 0,
    onSetField: vi.fn(),
    onRemoveOverride: vi.fn(),
    onToggleIgnored: vi.fn(),
    onDelete: vi.fn(),
    onFill: vi.fn(),
  }
}

describe('Grid', () => {
  it('renders each record', () => {
    render(
      <Grid
        {...commonProps()}
        records={[rec({ merchant: 'Netflix' }), rec({ merchant: 'Hulu' })]}
      />,
    )
    expect(screen.getByText('Netflix')).toBeInTheDocument()
    expect(screen.getByText('Hulu')).toBeInTheDocument()
  })

  it('clicking a cell opens an inline editor with the current value', async () => {
    const user = userEvent.setup()
    render(
      <Grid {...commonProps()} records={[rec({ merchant: 'Netflix' })]} />,
    )

    await user.click(screen.getByText('Netflix'))
    const input = screen.getByDisplayValue('Netflix')
    expect(input).toBeInTheDocument()
    expect(input.tagName).toBe('INPUT')
  })

  it('Enter commits the edit, calls onSetField, and advances to the next row', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(
      <Grid
        {...props}
        records={[
          rec({ merchant: 'Netflix' }),
          rec({ merchant: 'Hulu' }),
        ]}
      />,
    )

    await user.click(screen.getByText('Netflix'))
    const input = screen.getByDisplayValue('Netflix')
    await user.clear(input)
    await user.type(input, 'Disney+')
    await user.keyboard('{Enter}')

    expect(props.onSetField).toHaveBeenCalledWith(0, 'merchant', 'Disney+')
    // Editor moved to the same column on the next row.
    expect(screen.getByDisplayValue('Hulu')).toBeInTheDocument()
  })

  it('Escape cancels without saving', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} records={[rec({ merchant: 'Netflix' })]} />)

    await user.click(screen.getByText('Netflix'))
    const input = screen.getByDisplayValue('Netflix')
    await user.clear(input)
    await user.type(input, 'Disney+')
    await user.keyboard('{Escape}')

    expect(props.onSetField).not.toHaveBeenCalled()
    expect(screen.queryByDisplayValue('Disney+')).not.toBeInTheDocument()
  })

  it('ArrowDown abandons the edit (no save) and moves the editor down a row', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(
      <Grid
        {...props}
        records={[rec({ merchant: 'Netflix' }), rec({ merchant: 'Hulu' })]}
      />,
    )

    await user.click(screen.getByText('Netflix'))
    const input = screen.getByDisplayValue('Netflix')
    await user.clear(input)
    await user.type(input, 'Disney+')
    await user.keyboard('{ArrowDown}')

    expect(props.onSetField).not.toHaveBeenCalled()
    // Now editing Hulu's merchant cell.
    expect(screen.getByDisplayValue('Hulu')).toBeInTheDocument()
  })

  it('ArrowUp at the top row closes the editor without moving past the edge', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} records={[rec({ merchant: 'Netflix' })]} />)

    await user.click(screen.getByText('Netflix'))
    expect(screen.getByDisplayValue('Netflix')).toBeInTheDocument()
    await user.keyboard('{ArrowUp}')

    expect(props.onSetField).not.toHaveBeenCalled()
    expect(screen.queryByDisplayValue('Netflix')).not.toBeInTheDocument()
  })

  it('rows whose key is in sessionAddedKeys render with the grid-row-added class', () => {
    const a = rec({ merchant: 'Netflix' })
    const b = rec({ merchant: 'Hulu' })
    const { container } = render(
      <Grid
        {...commonProps()}
        records={[a, b]}
        sessionAddedKeys={new Set([a.key])}
      />,
    )
    const aCell = container.querySelector('.grid-row-added')
    expect(aCell).not.toBeNull()
    expect(aCell?.textContent).toContain('Netflix')
    // Only one row is flagged — Hulu is pre-existing and stays unbolded.
    expect(container.querySelectorAll('.grid-row-added')).toHaveLength(1)
  })

  it('typing in the filter narrows the displayed rows', async () => {
    const user = userEvent.setup()
    render(
      <Grid
        {...commonProps()}
        records={[
          rec({ merchant: 'Netflix' }),
          rec({ merchant: 'Whole Foods' }),
          rec({ merchant: 'Hulu' }),
        ]}
      />,
    )

    expect(screen.getByText('Whole Foods')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Filter transactions'), 'flix')

    expect(screen.getByText('Netflix')).toBeInTheDocument()
    expect(screen.queryByText('Whole Foods')).not.toBeInTheDocument()
    expect(screen.queryByText('Hulu')).not.toBeInTheDocument()
  })
})

describe('Grid CSV export', () => {
  it('shows no export button when onExport is omitted', () => {
    render(<Grid {...commonProps()} records={[rec({ merchant: 'Netflix' })]} />)
    expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull()
  })

  it('hands over every record when no filter is active', async () => {
    const user = userEvent.setup()
    const onExport = vi.fn()
    render(
      <Grid
        {...commonProps()}
        onExport={onExport}
        records={[rec({ merchant: 'Netflix' }), rec({ merchant: 'Hulu' })]}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Export CSV' }))
    expect(onExport).toHaveBeenCalledTimes(1)
    expect(onExport.mock.calls[0][0].map((r: TransactionRecord) => r.original.merchant))
      .toEqual(['Netflix', 'Hulu'])
  })

  it('hands over only the filtered rows', async () => {
    const user = userEvent.setup()
    const onExport = vi.fn()
    render(
      <Grid
        {...commonProps()}
        onExport={onExport}
        records={[rec({ merchant: 'Netflix' }), rec({ merchant: 'Hulu' })]}
      />,
    )

    await user.type(screen.getByLabelText('Filter transactions'), 'hulu')
    await user.click(screen.getByRole('button', { name: 'Export CSV' }))
    expect(onExport.mock.calls[0][0].map((r: TransactionRecord) => r.original.merchant))
      .toEqual(['Hulu'])
  })

  it('hands over the rows in the sorted order shown', async () => {
    const user = userEvent.setup()
    const onExport = vi.fn()
    render(
      <Grid
        {...commonProps()}
        onExport={onExport}
        records={[rec({ merchant: 'Netflix' }), rec({ merchant: 'Hulu' })]}
      />,
    )

    await user.click(screen.getByRole('button', { name: /^Sort by Merchant/ }))
    await user.click(screen.getByRole('button', { name: 'Export CSV' }))
    expect(onExport.mock.calls[0][0].map((r: TransactionRecord) => r.original.merchant))
      .toEqual(['Hulu', 'Netflix'])
  })
})

describe('Grid category dropdown', () => {
  const CATEGORIES = ['Groceries', 'Household - Other', 'Rent']

  /** Records whose effective categories make 'Rent' the most-used. */
  function usageRecords(): TransactionRecord[] {
    return [
      rec({ merchant: 'Landlord', category: 'Rent' }),
      rec({ merchant: 'Landlord 2', category: 'Rent' }),
      rec({ merchant: 'Safeway', category: 'Groceries' }),
    ]
  }

  function optionTexts(): string[] {
    return screen.getAllByRole('option').map((o) => o.textContent ?? '')
  }

  function highlighted(): string | null {
    const active = screen
      .getAllByRole('option')
      .find((o) => o.getAttribute('aria-selected') === 'true')
    return active?.textContent ?? null
  }

  it('opens with the editor, listing the most-used categories first', async () => {
    const user = userEvent.setup()
    render(
      <Grid {...commonProps()} categories={CATEGORIES} records={usageRecords()} />,
    )

    await user.click(screen.getByText('Groceries'))
    // Rent (2 uses) then Groceries (1) then the unused Household - Other.
    expect(optionTexts()).toEqual(['Rent', 'Groceries', 'Household - Other'])
    // Every category is offered, not just the one already in the cell, and the
    // highlight starts on that one so arrowing moves from where the user is.
    expect(highlighted()).toBe('Groceries')
  })

  it('ArrowDown moves down the dropdown, not down the transaction list', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} categories={CATEGORIES} records={usageRecords()} />)

    await user.click(screen.getByText('Groceries'))
    await user.keyboard('{ArrowDown}')

    expect(highlighted()).toBe('Household - Other')
    expect(props.onSetField).not.toHaveBeenCalled()
    // Still editing the same cell — the editor did not jump to another row.
    expect(screen.getByRole('combobox')).toHaveValue('Groceries')
  })

  it('ArrowUp stops at the top of the dropdown', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} categories={CATEGORIES} records={usageRecords()} />)

    await user.click(screen.getByText('Groceries'))
    await user.keyboard('{ArrowUp}{ArrowUp}')

    expect(highlighted()).toBe('Rent')
    expect(screen.getByRole('combobox')).toBeInTheDocument()
  })

  it('Enter commits whatever the arrows have highlighted', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} categories={CATEGORIES} records={usageRecords()} />)

    await user.click(screen.getByText('Groceries'))
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')

    expect(props.onSetField).toHaveBeenCalledWith(2, 'category', 'Household - Other')
  })

  it('matches a mistyped query against the full category name', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} categories={CATEGORIES} records={usageRecords()} />)

    await user.click(screen.getByText('Groceries'))
    await user.clear(screen.getByRole('combobox'))
    await user.type(screen.getByRole('combobox'), 'Housoer')

    expect(optionTexts()).toEqual(['Household - Other'])
    await user.keyboard('{Enter}')
    expect(props.onSetField).toHaveBeenCalledWith(2, 'category', 'Household - Other')
  })

  it('Escape collapses the dropdown and hands the arrows back to the grid', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} categories={CATEGORIES} records={usageRecords()} />)

    await user.click(screen.getByText('Groceries'))
    await user.keyboard('{Escape}')
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(screen.getByRole('combobox')).toBeInTheDocument()

    await user.keyboard('{ArrowDown}')
    expect(props.onSetField).not.toHaveBeenCalled()
    // The arrow went back to walking rows. This is the last row, so there is
    // nowhere to walk to and the editor simply closes.
    expect(screen.queryAllByRole('combobox')).toHaveLength(0)
  })

  it('a second Escape abandons the edit', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} categories={CATEGORIES} records={usageRecords()} />)

    await user.click(screen.getByText('Groceries'))
    await user.keyboard('{Escape}{Escape}')

    expect(props.onSetField).not.toHaveBeenCalled()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('Escape then Enter saves the typed text as a brand-new category', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} categories={CATEGORIES} records={usageRecords()} />)

    await user.click(screen.getByText('Groceries'))
    await user.clear(screen.getByRole('combobox'))
    // 'Gros' would loosely match Groceries, so the escape hatch matters here.
    await user.type(screen.getByRole('combobox'), 'Gros')
    await user.keyboard('{Escape}{Enter}')

    expect(props.onSetField).toHaveBeenCalledWith(2, 'category', 'Gros')
  })

  it('leaving a glanced-at cell keeps its value, even one not on the list', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(
      <Grid
        {...props}
        categories={CATEGORIES}
        records={[rec({ merchant: 'Shell', category: 'Gas From The CSV' })]}
      />,
    )

    // Open the editor and click away without typing or arrowing. The top
    // suggestion must not be written over a category the user never touched.
    await user.click(screen.getByText('Gas From The CSV'))
    await user.click(screen.getByText('Shell'))

    expect(props.onSetField).toHaveBeenCalledWith(0, 'category', 'Gas From The CSV')
  })

  it('clicking a suggestion commits it', async () => {
    const user = userEvent.setup()
    const props = commonProps()
    render(<Grid {...props} categories={CATEGORIES} records={usageRecords()} />)

    await user.click(screen.getByText('Groceries'))
    await user.click(screen.getByRole('option', { name: 'Household - Other' }))

    expect(props.onSetField).toHaveBeenCalledWith(2, 'category', 'Household - Other')
  })
})
