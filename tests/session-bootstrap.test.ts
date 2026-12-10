import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../src/api/client';
import { resolveBootstrap } from '../src/core/session';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('resolveBootstrap fallback', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('offers GitHub login when /auth/github/session exists but the visitor is logged out', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/web/bootstrap')) {
        return json(401, { error: 'bearer token required' });
      }
      if (url.endsWith('/auth/github/session')) {
        return json(200, { login: null, bound: false });
      }
      return json(401, { error: 'bearer token required' });
    });
    vi.stubGlobal('fetch', fetchMock);

    const bootstrap = await resolveBootstrap(new ApiClient(() => '', undefined, () => ''));

    expect(bootstrap.github_enabled).toBe(true);
    expect(bootstrap.github_username).toBeNull();
    expect(bootstrap.github_bound).toBe(false);
  });

  it('does not offer GitHub login when the route is disabled', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/web/bootstrap')) {
          return json(401, { error: 'bearer token required' });
        }
        if (url.endsWith('/auth/github/session')) {
          return json(404, { error: 'GitHub login is disabled' });
        }
        return json(401, { error: 'bearer token required' });
      }),
    );

    const bootstrap = await resolveBootstrap(new ApiClient(() => '', undefined, () => ''));

    expect(bootstrap.github_enabled).toBe(false);
  });
});
