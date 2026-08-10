/**
 * Save payload shape validation — server only.
 *
 * Only `actions.ts` ('use server') imports this. Keep it that way: Zod is a
 * real dependency weight, and nothing here is needed to render a row — the
 * client-side precheck uses `./rowValidation` instead, which has no import
 * that would pull Zod into the `/orders` client bundle.
 */

import { z } from 'zod';

import { MAX_ORDER_ROWS } from '@/lib/redux/features/orders/types';

export const savedRowSchema = z.object({
  id: z.string().min(1),
  readerId: z.string().min(1),
  bookId: z.string().min(1),
});

export const savedRowsSchema = z
  .array(savedRowSchema)
  .min(1)
  .max(MAX_ORDER_ROWS);
