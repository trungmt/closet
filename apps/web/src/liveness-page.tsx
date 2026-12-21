import { useQuery } from '@tanstack/react-query';
import { api } from './api.ts';

const path = '/api/health/live';

/**
 * Milestone 1's check: the backend's liveness reply, shown as it arrived.
 * The page shows only the request and the reply, with no sentence of its own,
 * so it holds no text to translate (the user, 2026-12-19). The first product
 * screen brings the translation library.
 */
export function LivenessPage() {
  const liveness = useQuery({
    queryKey: ['liveness'],
    queryFn: async () => {
      const { data, error, response } = await api.GET(path);
      return { httpStatus: response.status, body: data ?? error };
    },
  });

  return (
    <main style={{ fontFamily: 'monospace', padding: '1rem', overflowWrap: 'anywhere' }}>
      <code>
        GET {path} → {liveness.isPending && '…'}
        {liveness.isError && `✕ ${liveness.error.name}`}
        {liveness.isSuccess &&
          `${liveness.data.httpStatus} ${JSON.stringify(liveness.data.body) ?? ''}`}
      </code>
    </main>
  );
}
