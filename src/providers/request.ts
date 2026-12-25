export class ProviderError extends Error {
  readonly status: number;

  constructor(provider: string, status: number) {
    super(`${provider} answered with status ${status}`);
    this.name = 'ProviderError';
    this.status = status;
  }
}

export async function getJson<T>(provider: string, url: URL, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}
