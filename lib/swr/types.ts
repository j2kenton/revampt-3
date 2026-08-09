/**
 * SWR Type Definitions
 *
 * Common types used across SWR hooks and components
 */

/**
 * Generic API response wrapper
 */
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

/**
 * Paginated response type
 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * User data type (example)
 */
export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: 'admin' | 'user' | 'guest';
  createdAt: string;
  updatedAt: string;
}

/**
 * Post data type (example)
 */
export interface Post {
  id: string;
  title: string;
  content: string;
  authorId: string;
  author?: User;
  published: boolean;
  createdAt: string;
  updatedAt: string;
  tags?: string[];
}

/**
 * Todo item type (example)
 */
export interface Todo {
  id: string;
  title: string;
  completed: boolean;
  userId: string;
  createdAt: string;
}

/**
 * FreeAPI.app envelope — every endpoint wraps its payload in
 * { statusCode, data, message, success }, and the list endpoints nest the
 * item array one level deeper at data.data.
 */
export interface FreeApiListResponse<T> {
  statusCode: number;
  data: {
    page: number;
    limit: number;
    totalPages: number;
    totalItems: number;
    data: T[];
  };
  message: string;
  success: boolean;
}

/**
 * A reader item from /public/randomusers (only the fields we consume)
 */
export interface FreeApiReader {
  id: number | string;
  name: {
    title: string;
    first: string;
    last: string;
  };
}

/**
 * A book item from /public/books (only the fields we consume)
 */
export interface FreeApiBook {
  id: number | string;
  volumeInfo: {
    title: string;
    authors?: string[];
  };
}

/**
 * Narrow shape the orders UI consumes — components never see the raw API
 */
export interface SelectOption {
  id: string;
  label: string;
}

/**
 * SWR configuration options
 */
export interface SwrConfig {
  revalidateOnFocus?: boolean;
  revalidateOnReconnect?: boolean;
  refreshInterval?: number;
  dedupingInterval?: number;
}
