import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { mockHost, sampleSnapshot } from './helpers';

const signedInBootstrap = {
  'GET /api/web/bootstrap': {
    body: { github_enabled: true, github_username: 'octocat', github_bound: true, installer_origin: null },
  },
  '/api/health': { body: { ok: true, role: 'prover', roles: ['prover'], member_id: 'octo' } },
  '/api/cluster/live': { body: sampleSnapshot() },
};

const anonymousBootstrap = {
  'GET /api/web/bootstrap': { status: 401, body: {} },
  '/api/runtime': { body: { github_login: true } },
  '/auth/github/session': { body: { login: null, bound: false } },
};

function renderAt(path: string) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('account page', () => {
  it('lands the OAuth callback on GET /auth/github/account#welcome and reads POST /auth/github/account {}', async () => {
    const { calls } = mockHost({
      ...signedInBootstrap,
      'POST /auth/github/account': {
        body: {
          login: 'octocat',
          github_id: 1,
          member_id: 'octo',
          roles: ['prover', 'planner'],
          work: { solved: { total: 12, nodes: [] }, active: { total: 2, nodes: [] } },
          devices: [{ id: 1, name: 'laptop', role: 'prover' }],
        },
      },
    });
    renderAt('/auth/github/account#welcome');

    expect(await screen.findByRole('heading', { level: 2, name: 'octocat' })).toBeInTheDocument();
    expect(screen.getByText('GitHub 登录成功。')).toBeInTheDocument();
    expect(screen.getByText('octo')).toBeInTheDocument();
    expect(screen.getByText('prover、planner')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    const post = calls.find((call) => call.method === 'POST' && call.path === '/auth/github/account');
    expect(post?.body).toEqual({});
  });

  it('shows a pending binding', async () => {
    mockHost({
      ...signedInBootstrap,
      'POST /auth/github/account': { body: { login: 'octocat', member_id: null, pending: 'bob', roles: [] } },
    });
    renderAt('/account');
    expect(await screen.findByText('bob（待管理员核准）')).toBeInTheDocument();
    expect(screen.getByText('尚未分配')).toBeInTheDocument();
  });

  it('offers GitHub sign-in when the session is missing (Host 403)', async () => {
    mockHost({
      ...anonymousBootstrap,
      'POST /auth/github/account': { status: 403, body: { error: 'GitHub session expired' } },
    });
    renderAt('/account');
    expect(await screen.findByText('尚未登录，或 GitHub 会话已过期。')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '使用 GitHub 登录' })).toHaveAttribute('href', '/auth/github/start');
  });

  it('explains when GitHub login is disabled (Host 404)', async () => {
    mockHost({
      ...anonymousBootstrap,
      'POST /auth/github/account': { status: 404, body: { error: 'GitHub login is disabled' } },
    });
    renderAt('/account');
    expect(await screen.findByText('此 Host 未开启 GitHub 登录。')).toBeInTheDocument();
  });
});
