'use server';

import type { ZodIssue } from 'zod';

import { getLibraryCatalog } from '@/lib/library/api';
import {
  MAX_ORDER_ROWS,
  type OrderRow,
} from '@/lib/redux/features/orders/types';

import { INCOMPLETE_ROW_MESSAGE, isRowSavable, toIdSet } from './rowValidation';
import { savedRowsSchema } from './schema';

export type SaveOrdersResult =
  | { status: 'success'; savedCount: number }
  | { status: 'error'; message: string };

/**
 * Turns a validation failure into something the user can act on.
 *
 * An array-level issue (empty `path`) is the row ceiling; anything with a
 * deeper path is a row that is missing a selection. Reporting them all as
 * "add a reader and a book" would leave someone at the ceiling with no way to
 * work out that they need to *remove* rows.
 */
function describeShapeFailure(issues: readonly ZodIssue[]): string {
  const countIssue = issues.find((issue) => issue.path.length === 0);

  if (countIssue?.code === 'too_big') {
    return `A list can hold at most ${MAX_ORDER_ROWS} rows. Please remove some before saving.`;
  }

  return INCOMPLETE_ROW_MESSAGE;
}

/**
 * Persists the finished list.
 *
 * The payload is client-controlled, so it is fully re-validated here: shape
 * and count first, then every id against the authoritative catalog — a
 * non-empty string is not evidence that a reader or book actually exists.
 *
 * There is no durable backend in this repo, so validation is the whole write
 * path; a database insert or upstream POST slots in where the log line is.
 * Only the row count is logged, never the rows themselves.
 */
export async function saveOrders(rows: OrderRow[]): Promise<SaveOrdersResult> {
  const parsed = savedRowsSchema.safeParse(rows);

  if (!parsed.success) {
    return {
      status: 'error',
      message: describeShapeFailure(parsed.error.issues),
    };
  }

  // An empty list has no ids to verify, so it saves without ever touching
  // the catalog — a catalog outage is not a reason to refuse clearing a list.
  if (parsed.data.length === 0) {
    console.info('[orders] Saved a list of 0 row(s)');

    return { status: 'success', savedCount: 0 };
  }

  const { readers, books, hasLoadError } = await getLibraryCatalog();

  if (hasLoadError) {
    // Refusing beats saving unverified ids — the catalog is the only thing
    // that can tell us whether these selections are real.
    return {
      status: 'error',
      message:
        'Could not check the list against the catalog. Please try again.',
    };
  }

  const readerIds = toIdSet(readers);
  const bookIds = toIdSet(books);

  if (!parsed.data.every((row) => isRowSavable(row, readerIds, bookIds))) {
    return {
      status: 'error',
      message:
        'Some rows point at a reader or book that is no longer available. Please choose again.',
    };
  }

  console.info(`[orders] Saved a list of ${parsed.data.length} row(s)`);

  return { status: 'success', savedCount: parsed.data.length };
}
