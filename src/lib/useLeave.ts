import { type Href, useRouter } from 'expo-router';

// Back, or a known screen when a direct link left no history.
export function useLeave(fallback: Href = '/') {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(fallback));
}
