import createClient, { type ClientOptions } from 'openapi-fetch';
import type { paths } from './schema.ts';

export type { components, operations, paths } from './schema.ts';

/**
 * The typed client for Closet's API. Its types are generated from the
 * committed OpenAPI spec (ADR 0007), so a request or reply that no longer
 * matches the backend fails the typecheck.
 *
 * In the browser the default base URL is the page's own origin, where the API
 * sits under /api (ADR 0019). Callers in Node pass the backend's origin.
 */
export function createApiClient(options: ClientOptions = {}) {
  return createClient<paths>(options);
}

export type ApiClient = ReturnType<typeof createApiClient>;
