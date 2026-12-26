import { QueryClient } from '@tanstack/react-query';

/** Shared QueryClient instance for the app. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export {
  detailQueryKey,
  findCachedNumber,
  seedNumberDetailCache,
  type CachedNumberMatch,
} from './numberCache';
