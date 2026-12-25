export class ProviderError extends Error {
  readonly status: number;

  constructor(provider: string, status: number) {
    super(`${provider} answered with status ${status}`);
    this.name = 'ProviderError';
    this.status = status;
  }
}

/** The base can be relative to the page, as in `/api/geocode`. */
export function endpoint(base: string, path: string, params: URLSearchParams | Record<string, string>): URL {
  const url = new URL(base, globalThis.location?.href);
  url.pathname = `${url.pathname.replace(/\/$/, '')}/${path}`;
  for (const [name, value] of new URLSearchParams(params)) url.searchParams.append(name, value);
  return url;
}

export async function getJson<T>(provider: string, url: URL, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}
