import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchWrapped, WrappedFetchError } from '../src/github';
import { SAMPLE_DATA } from '../src/sample';

function stubFetch(impl: (url: string) => Promise<unknown>): void {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => impl(url)));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchWrapped failure routing', () => {
  it('falls back to the bundled sample on a connection-level failure', async () => {
    stubFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    const data = await fetchWrapped(SAMPLE_DATA.username, 2026, { forceRefresh: true });
    expect(data.source).toBe('sample');
    expect(data.totals.commits).toBe(SAMPLE_DATA.totals.commits);
  });

  it('falls back to the bundled sample when rate-limited', async () => {
    stubFetch(async () => ({ status: 403, ok: false, json: async () => ({}) }));
    const data = await fetchWrapped(SAMPLE_DATA.username, 2026, { forceRefresh: true });
    expect(data.source).toBe('sample');
  });

  it('reports network errors for other usernames instead of faking a story', async () => {
    stubFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(fetchWrapped('someone-else', 2026, { forceRefresh: true })).rejects.toMatchObject({
      code: 'network',
    });
  });

  it('reports not-found on a GitHub 404', async () => {
    stubFetch(async () => ({ status: 404, ok: false, json: async () => ({}) }));
    const err = await fetchWrapped('no-such-user-xyz', 2026, { forceRefresh: true }).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(WrappedFetchError);
    expect((err as WrappedFetchError).code).toBe('not-found');
  });

  it('reports rate-limited on a GitHub 403 for other usernames', async () => {
    stubFetch(async () => ({ status: 403, ok: false, json: async () => ({}) }));
    await expect(fetchWrapped('someone-else', 2026, { forceRefresh: true })).rejects.toMatchObject({
      code: 'rate-limited',
    });
  });
});
