/**
 * OrderRow Component Tests
 *
 * OrderRow is presentational — it reports intent upward and holds no store
 * state — so these tests assert on the rendered contract and the callbacks.
 */

import type { ComponentProps } from 'react';
import { render, screen, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import type { SelectOption } from '@/lib/library/types';
import type { OrderRow as OrderRowState } from '@/lib/redux/features/orders/types';

import OrderRow from './OrderRow';

const readers: SelectOption[] = [
  { id: 'r1', label: 'Ada Lovelace' },
  { id: 'r2', label: 'Alan Turing' },
];

const books: SelectOption[] = [
  { id: 'b1', label: 'Dune, Frank Herbert' },
  { id: 'b2', label: 'Foundation, Isaac Asimov' },
];

const emptyRow: OrderRowState = {
  id: 'initial-row',
  readerId: null,
  bookId: null,
};

type Handlers = Pick<
  ComponentProps<typeof OrderRow>,
  'onReaderChange' | 'onBookChange' | 'onAdd' | 'onDelete'
>;

function renderRow(props: Partial<ComponentProps<typeof OrderRow>> = {}) {
  const handlers = {
    onReaderChange: jest.fn(),
    onBookChange: jest.fn(),
    onAdd: jest.fn(),
    onDelete: jest.fn(),
  } satisfies Handlers;

  const markup = (overrides: Partial<ComponentProps<typeof OrderRow>>) => (
    <ul>
      <OrderRow
        row={emptyRow}
        position={1}
        readers={readers}
        books={books}
        isLast
        canDelete={false}
        canAdd
        hasLoadError={false}
        focusRequestId={null}
        {...handlers}
        {...overrides}
      />
    </ul>
  );

  const view: RenderResult = render(markup(props));

  return {
    ...handlers,
    rerenderWith: (overrides: Partial<ComponentProps<typeof OrderRow>>) =>
      view.rerender(markup({ ...props, ...overrides })),
  };
}

describe('OrderRow', () => {
  it('renders labeled reader and book selects with their options', () => {
    renderRow();

    expect(
      screen.getByRole('combobox', { name: /reader/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /book/i })).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Ada Lovelace' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Dune, Frank Herbert' }),
    ).toBeInTheDocument();
  });

  it('groups its fields under the row position', () => {
    renderRow({ position: 3 });

    expect(screen.getByRole('group', { name: 'Row 3' })).toBeInTheDocument();
  });

  it('shows the add button only on the last row', () => {
    renderRow({ isLast: false });

    expect(
      screen.queryByRole('button', { name: /add row/i }),
    ).not.toBeInTheDocument();
  });

  it('reports the selected reader upward', async () => {
    const user = userEvent.setup();
    const { onReaderChange } = renderRow();

    await user.selectOptions(
      screen.getByRole('combobox', { name: /reader/i }),
      'r2',
    );

    expect(onReaderChange).toHaveBeenCalledWith('initial-row', 'r2');
  });

  it('reports the selected book upward', async () => {
    const user = userEvent.setup();
    const { onBookChange } = renderRow();

    await user.selectOptions(
      screen.getByRole('combobox', { name: /book/i }),
      'b1',
    );

    expect(onBookChange).toHaveBeenCalledWith('initial-row', 'b1');
  });

  it('requests a new row when + is pressed', async () => {
    const user = userEvent.setup();
    const { onAdd } = renderRow();

    await user.click(screen.getByRole('button', { name: /add row/i }));

    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  describe('when the list is at its row ceiling', () => {
    it('marks add as unavailable but keeps it reachable and explained', () => {
      renderRow({ canAdd: false });

      const addButton = screen.getByRole('button', { name: /add row/i });

      expect(addButton).toHaveAttribute('aria-disabled', 'true');
      expect(addButton).toBeEnabled();
      expect(addButton).toHaveAccessibleDescription(/at most 100 rows/i);
    });

    it('ignores the click', async () => {
      const user = userEvent.setup();
      const { onAdd } = renderRow({ canAdd: false });

      await user.click(screen.getByRole('button', { name: /add row/i }));

      expect(onAdd).not.toHaveBeenCalled();
    });
  });

  it('deletes the row when deletion is allowed', async () => {
    const user = userEvent.setup();
    const { onDelete } = renderRow({ canDelete: true });

    await user.click(screen.getByRole('button', { name: /delete row/i }));

    expect(onDelete).toHaveBeenCalledWith('initial-row');
  });

  describe('when the row cannot be deleted', () => {
    it('marks delete as unavailable but keeps it reachable and explained', () => {
      renderRow({ canDelete: false });

      const deleteButton = screen.getByRole('button', { name: /delete row/i });

      expect(deleteButton).toHaveAttribute('aria-disabled', 'true');
      // aria-disabled, not disabled: a keyboard user can still reach the
      // control and hear why it does nothing.
      expect(deleteButton).toBeEnabled();
      expect(deleteButton).toHaveAccessibleDescription(/at least one row/i);
    });

    it('ignores the click', async () => {
      const user = userEvent.setup();
      const { onDelete } = renderRow({ canDelete: false });

      await user.click(screen.getByRole('button', { name: /delete row/i }));

      expect(onDelete).not.toHaveBeenCalled();
    });
  });

  it('disables a dropdown and says so when the catalog failed to load', () => {
    renderRow({ readers: [], books: [], hasLoadError: true });

    expect(screen.getByRole('combobox', { name: /reader/i })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /book/i })).toBeDisabled();
    expect(
      screen.getByRole('option', { name: 'Readers unavailable' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Books unavailable' }),
    ).toBeInTheDocument();
  });

  it('distinguishes an empty catalog from a failed one', () => {
    renderRow({ readers: [], books: [], hasLoadError: false });

    expect(
      screen.getByRole('option', { name: 'No readers available' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'No books available' }),
    ).toBeInTheDocument();
  });

  it('takes focus when the list asks it to', () => {
    renderRow({ focusRequestId: 1 });

    expect(screen.getByRole('combobox', { name: /reader/i })).toHaveFocus();
  });

  it('takes focus again on a repeat request', async () => {
    const user = userEvent.setup();
    const { rerenderWith } = renderRow({ focusRequestId: 1 });

    // Something else steals focus between the two requests
    await user.click(screen.getByRole('combobox', { name: /book/i }));
    expect(screen.getByRole('combobox', { name: /reader/i })).not.toHaveFocus();

    rerenderWith({ focusRequestId: 2 });

    expect(screen.getByRole('combobox', { name: /reader/i })).toHaveFocus();
  });
});
