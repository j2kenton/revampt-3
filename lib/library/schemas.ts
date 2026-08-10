/**
 * Library response schemas
 *
 * The upstream API is public and unversioned, so its payloads are treated as
 * untrusted input and validated before anything reaches the UI.
 */

import { z } from 'zod';

/**
 * FreeAPI.app wraps every list payload in
 * `{ statusCode, data: { page, limit, …, data: [...] }, message, success }`.
 *
 * Items stay `unknown` here deliberately: they are validated one at a time in
 * the mappers, so a single malformed record can't blank an entire dropdown.
 */
export const libraryListEnvelopeSchema = z.object({
  data: z.object({
    data: z.array(z.unknown()),
  }),
});

/** Ids come back as numbers on some endpoints and strings on others. */
const idSchema = z.union([z.string(), z.number()]).transform(String);

export const readerSchema = z.object({
  id: idSchema,
  name: z.object({
    first: z.string(),
    last: z.string(),
  }),
});

export const bookSchema = z.object({
  id: idSchema,
  volumeInfo: z.object({
    title: z.string(),
    authors: z.array(z.string()).optional(),
  }),
});

export type Reader = z.infer<typeof readerSchema>;
export type Book = z.infer<typeof bookSchema>;
