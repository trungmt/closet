import { createApiClient } from '@closet/api-client';

// The page's own origin: the API sits under /api on it (ADR 0019).
export const api = createApiClient();
