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
  'onReaderChange' | 'onBookChange' | 'onDelete'
>;

function renderRow(props: Partial<ComponentProps<typeof OrderRow>> = {}) {
  const handlers = {
    onReaderChange: jest.fn(),
    onBookChange: jest.fn(),
    onDelete: jest.fn(),
  } satisfies Handlers;

  const markup = (overrides: Partial<ComponentProps<typeof OrderRow>>) => (
    <ul>
      <OrderRow
        row={emptyRow}
        position={1}
        readers={readers}
        books={books}
        canDelete={false}
        isDraft={false}
        animateEntrance={false}
        hasReadersLoadError={false}
        hasBooksLoadError={false}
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
  it('renders labeled reader-name and book-title selects with their options', () => {
    renderRow();

    expect(
      screen.getByRole('combobox', { name: 'Reader name' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Book title' }),
    ).toBeInTheDocument();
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

  it('shows the row number as its own column', () => {
    renderRow({ position: 7 });

    // Decorative for screen readers — the fieldset legend already carries
    // the position — but visible to everyone else.
    expect(screen.getByText('7')).toHaveAttribute('aria-hidden', 'true');
  });

  it('reports the selected reader upward', async () => {
    const user = userEvent.setup();
    const { onReaderChange } = renderRow();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Reader name' }),
      'r2',
    );

    expect(onReaderChange).toHaveBeenCalledWith('initial-row', 'r2');
  });

  it('reports the selected book upward', async () => {
    const user = userEvent.setup();
    const { onBookChange } = renderRow();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Book title' }),
      'b1',
    );

    expect(onBookChange).toHaveBeenCalledWith('initial-row', 'b1');
  });

  it('deletes the row when deletion is allowed', async () => {
    const user = userEvent.setup();
    const { onDelete } = renderRow({ canDelete: true, position: 2 });

    await user.click(screen.getByRole('button', { name: 'Delete row 2' }));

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

    it('explains the trailing draft in its own words', () => {
      renderRow({ canDelete: false, isDraft: true });

      expect(
        screen.getByRole('button', { name: /delete row/i }),
      ).toHaveAccessibleDescription(/where the next entry goes/i);
    });

    it('ignores the click', async () => {
      const user = userEvent.setup();
      const { onDelete } = renderRow({ canDelete: false });

      await user.click(screen.getByRole('button', { name: /delete row/i }));

      expect(onDelete).not.toHaveBeenCalled();
    });
  });

  it('disables a dropdown and says so when the catalog failed to load', () => {
    renderRow({
      readers: [],
      books: [],
      hasReadersLoadError: true,
      hasBooksLoadError: true,
    });

    expect(
      screen.getByRole('combobox', { name: 'Reader name' }),
    ).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Book title' })).toBeDisabled();
    expect(
      screen.getByRole('option', { name: 'Readers unavailable' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Books unavailable' }),
    ).toBeInTheDocument();
  });

  it('distinguishes an empty catalog from a failed one', () => {
    renderRow({
      readers: [],
      books: [],
      hasReadersLoadError: false,
      hasBooksLoadError: false,
    });

    expect(
      screen.getByRole('option', { name: 'No readers available' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'No books available' }),
    ).toBeInTheDocument();
  });

  it('does not call a healthy dropdown unavailable when only the other source failed', () => {
    // Readers failed to load; books loaded fine. Each select must reflect
    // only its own source — a global error flag would wrongly disable and
    // mislabel the book dropdown too.
    renderRow({
      readers: [],
      books,
      hasReadersLoadError: true,
      hasBooksLoadError: false,
    });

    expect(
      screen.getByRole('combobox', { name: 'Reader name' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('option', { name: 'Readers unavailable' }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('combobox', { name: 'Book title' }),
    ).not.toBeDisabled();
    expect(
      screen.queryByRole('option', { name: 'Books unavailable' }),
    ).not.toBeInTheDocument();
  });

  it('takes focus when the list asks it to', () => {
    renderRow({ focusRequestId: 1 });

    expect(
      screen.getByRole('combobox', { name: 'Reader name' }),
    ).toHaveFocus();
  });

  it('takes focus again on a repeat request', async () => {
    const user = userEvent.setup();
    const { rerenderWith } = renderRow({ focusRequestId: 1 });

    // Something else steals focus between the two requests
    await user.click(screen.getByRole('combobox', { name: 'Book title' }));
    expect(
      screen.getByRole('combobox', { name: 'Reader name' }),
    ).not.toHaveFocus();

    rerenderWith({ focusRequestId: 2 });

    expect(
      screen.getByRole('combobox', { name: 'Reader name' }),
    ).toHaveFocus();
  });
});
