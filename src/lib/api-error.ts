/** Plain words for a failed API response; `fallback` says what did not happen. */
export function apiError(res: Pick<Response, 'status' | 'headers'>, fallback: string): string {
  if (res.status === 401) return 'Your session ended. Sign in again.';
  if (res.status === 429) {
    return Number(res.headers.get('Retry-After')) > 3600
      ? 'Daily limit reached. Try again tomorrow.'
      : 'Too many requests. Wait a minute and try again.';
  }
  return fallback;
}
