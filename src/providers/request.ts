export class ProviderError extends Error {
  readonly status: number;

  constructor(provider: string, status: number) {
    super(`${provider} answered with status ${status}`);
    this.name = 'ProviderError';
    this.status = status;
  }
}

/** The base can be relative to the page, as in `/api/geocode`. */
export const endpoint = (path: string, base: string): URL =>
  new URL(path, new URL(base.endsWith('/') ? base : `${base}/`, globalThis.location?.href));

export async function getJson<T>(provider: string, url: URL, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}
