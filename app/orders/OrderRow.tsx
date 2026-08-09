'use client';

import { Button } from '@/components/ui/button';
import { useAppDispatch } from '@/lib/redux/hooks';
import {
  addRow,
  deleteRow,
  setBook,
  setReader,
} from '@/lib/redux/features/orders/actions';
import type { OrderRow as OrderRowState } from '@/lib/redux/features/orders/types';
import type { SelectOption } from '@/lib/swr/types';

interface OrderRowProps {
  row: OrderRowState;
  readers: SelectOption[];
  books: SelectOption[];
  isLast: boolean;
  canDelete: boolean;
  isLoading: boolean;
}

export default function OrderRow({
  row,
  readers,
  books,
  isLast,
  canDelete,
  isLoading,
}: OrderRowProps) {
  const dispatch = useAppDispatch();

  const readerSelectId = `reader-${row.id}`;
  const bookSelectId = `book-${row.id}`;

  return (
    <li>
      <label htmlFor={readerSelectId}>Reader</label>
      <select
        id={readerSelectId}
        value={row.readerId ?? ''}
        disabled={isLoading}
        onChange={(event) => dispatch(setReader(row.id, event.target.value))}
      >
        <option value="">
          {isLoading ? 'Loading…' : 'Select a reader'}
        </option>
        {readers.map((reader) => (
          <option key={reader.id} value={reader.id}>
            {reader.label}
          </option>
        ))}
      </select>

      <label htmlFor={bookSelectId}>Book</label>
      <select
        id={bookSelectId}
        value={row.bookId ?? ''}
        disabled={isLoading}
        onChange={(event) => dispatch(setBook(row.id, event.target.value))}
      >
        <option value="">{isLoading ? 'Loading…' : 'Select a book'}</option>
        {books.map((book) => (
          <option key={book.id} value={book.id}>
            {book.label}
          </option>
        ))}
      </select>

      <Button
        type="button"
        variant="outline"
        aria-label="Delete row"
        disabled={!canDelete}
        onClick={() => dispatch(deleteRow(row.id))}
      >
        −
      </Button>

      {isLast && (
        <Button
          type="button"
          aria-label="Add row"
          onClick={() => dispatch(addRow())}
        >
          +
        </Button>
      )}
    </li>
  );
}
