import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { mockHost, sampleSnapshot } from './helpers';

function host() {
  return mockHost({
    'GET /api/web/bootstrap': { status: 401, body: {} },
    '/api/runtime': { body: { github_login: true } },
    '/auth/github/session': { body: { login: null, bound: false } },
    '/api/cluster/live?public=1': { body: sampleSnapshot() },
    'POST /auth/github/account': { status: 403, body: { error: 'GitHub session expired' } },
  });
}

function renderAt(path: string) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('routes', () => {
  it.each(['/live', '/status', '/#live', '/#live/live-members'])('sends the old console link %s to the monitor', async (path) => {
    host();
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: '集群监控' })).toBeInTheDocument();
    expect(location.pathname).toBe('/monitor');
  });

  it.each(['/join#invite?code=x', '/admin', '/does-not-exist'])('lands retired or unknown path %s on the home page', async (path) => {
    host();
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'ProofMesh' })).toBeInTheDocument();
    await waitFor(() => expect(location.pathname).toBe('/'));
  });

  it('keeps the home page for other fragments', async () => {
    host();
    renderAt('/#workbench/L-a');
    expect(await screen.findByRole('heading', { level: 1, name: 'ProofMesh' })).toBeInTheDocument();
  });

  it('marks the current page in the main navigation', async () => {
    host();
    renderAt('/monitor');
    const nav = screen.getByRole('navigation', { name: '主导航' });
    expect(nav.querySelector('[aria-current="page"]')).toHaveTextContent('监控');
    await screen.findByText('2,251');
  });

  it('mounts the account page on the canonical OAuth landing path', async () => {
    host();
    renderAt('/auth/github/account');
    expect(await screen.findByRole('heading', { level: 1, name: '个人中心' })).toBeInTheDocument();
  });

  it('shows site notices under the header on every page', async () => {
    mockHost({
      'GET /api/web/bootstrap': { status: 401, body: {} },
      '/api/runtime': { body: { github_login: true } },
      '/auth/github/session': { body: { login: null, bound: false } },
      '/api/cluster/live?public=1': { body: sampleSnapshot() },
      '/api/site-notices': { body: { notices: [{ id: 9, body: '今晚 23:00 维护', level: 'warning', public: true }] } },
    });
    renderAt('/monitor');
    const region = await screen.findByRole('region', { name: '站点公告' });
    expect(region).toHaveTextContent('今晚 23:00 维护');
    await screen.findByText('2,251');
  });
});
