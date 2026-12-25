import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminOverview } from '../src/api/types';
import { ConfirmProvider, ToastProvider } from '../src/components/ui';
import { SessionProvider } from '../src/core/session';
import { ConfigTab } from '../src/features/admin/ConfigTab';
import { mockHost, type Route } from './helpers';

function makeOverview(controls: AdminOverview['config']['controls'] = []): AdminOverview {
  return {
    maintenance: { enabled: false, updated_at: 1 },
    config: {
      goldbach_focus: {
        value: { enabled: false, focus_limit: 1, mode: 'auto', task_ids: [] },
        startup: { enabled: false, focus_limit: 1, mode: 'auto', task_ids: [] },
        overridden: false,
      },
      controls,
      deployment: [],
    },
    broadcasts: [],
    live: { runtime: { server_time: 1 } },
    github: { requests: [] },
  } as unknown as AdminOverview;
}

function renderConfigTab(overview: AdminOverview = makeOverview(), onRefreshOverview = vi.fn()) {
  return render(
    <MemoryRouter initialEntries={['/admin?tab=config']}>
      <SessionProvider>
        <ToastProvider>
          <ConfirmProvider>
            <ConfigTab
              overview={overview}
              overviewReady
              overviewError={null}
              onRefreshOverview={onRefreshOverview}
            />
          </ConfirmProvider>
        </ToastProvider>
      </SessionProvider>
    </MemoryRouter>,
  );
}

function baseRoutes(extra: Record<string, Route>): Record<string, Route> {
  return {
    '/api/web/bootstrap': {
      body: {
        github_enabled: true,
        github_username: 'ada',
        github_bound: true,
        installer_origin: null,
      },
    },
    '/api/health': {
      body: {
        ok: true,
        role: 'admin',
        roles: ['admin'],
        member_id: 'ada',
      },
    },
    '/api/site-notices': { body: { notices: [] } },
    ...extra,
  };
}

beforeEach(() => {
  localStorage.clear();
  delete window.__PROOFMESH_CONFIG__;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('ConfigTab optimistic concurrency (CAS) & reset draft preservation', () => {
  it('freezes expected while dirty across background settings refresh and triggers 409 instead of silently overwriting', async () => {
    let serverSetting = { value: 10, startup: 5, overridden: true, version: 1 };

    const { calls } = mockHost(
      baseRoutes({
        '/api/admin/settings': () => ({ body: { lease_seconds: { ...serverSetting } } }),
        'POST /api/admin/settings': (init) => {
          const body = JSON.parse(String(init?.body)) as { key: string; expected: unknown; value: unknown };
          if (body.expected !== serverSetting.version) {
            return { status: 409, body: { error: 'setting version mismatch' } };
          }
          serverSetting = {
            value: Number(body.value),
            startup: 5,
            overridden: true,
            version: serverSetting.version + 1,
          };
          return { body: { ...serverSetting } };
        },
      }),
    );

    renderConfigTab();

    const card = (await screen.findAllByText('lease_seconds'))[0].closest('article')!;
    expect(within(card).getByText('v1')).toBeInTheDocument();

    const input = within(card).getByRole('spinbutton') as HTMLInputElement;
    expect(input.value).toBe('10');

    // Admin A edits the setting (dirty = true, draft = '20', frozen expected = 1).
    fireEvent.change(input, { target: { value: '20' } });
    expect(input.value).toBe('20');

    // Admin B updates the same setting on the server to version 2 (value = 15).
    serverSetting = { value: 15, startup: 5, overridden: true, version: 2 };

    // A background settings refresh runs (tab becomes visible -> GET /api/admin/settings).
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    await act(async () => {
      fireEvent(document, new Event('visibilitychange'));
    });

    // The card shows the refreshed server badge v2, while preserving Admin A's draft.
    expect(await within(card).findByText('v2')).toBeInTheDocument();
    expect(input.value).toBe('20');

    // Admin A submits: MUST send frozen expected = 1, NOT the refreshed server version 2.
    fireEvent.click(within(card).getByRole('button', { name: '保存设置' }));

    await waitFor(() => {
      const post = calls.find((c) => c.method === 'POST' && c.path === '/api/admin/settings');
      expect(post?.body).toEqual({ key: 'lease_seconds', expected: 1, value: 20 });
    });

    // Host rejects with 409 and UI surfaces the conflict prompt while keeping Admin A's draft.
    expect(await within(card).findByText(/409 冲突/)).toBeInTheDocument();
    expect(input.value).toBe('20');

    // Admin A clicks "刷新重载": draft & expected update to server's v2 (15).
    fireEvent.click(within(card).getByRole('button', { name: '刷新重载' }));
    await waitFor(() => {
      expect(input.value).toBe('15');
    });

    // Admin A edits again and saves -> now sends expected = 2 and succeeds.
    fireEvent.change(input, { target: { value: '25' } });
    fireEvent.click(within(card).getByRole('button', { name: '保存设置' }));

    await waitFor(() => {
      const retryPost = calls
        .filter((c) => c.method === 'POST' && c.path === '/api/admin/settings')
        .find((c) => (c.body as Record<string, unknown>).expected === 2);
      expect(retryPost?.body).toEqual({ key: 'lease_seconds', expected: 2, value: 25 });
    });
    expect(await within(card).findByText('v3')).toBeInTheDocument();
  });

  it('preserves dirty draft and frozen expected when VersionedSettingCardBody reset fails or conflicts, and clears dirty after success', async () => {
    let serverSetting = { value: 10, startup: 5, overridden: true, version: 1 };
    let failReset = true;

    const { calls } = mockHost(
      baseRoutes({
        '/api/admin/settings': () => ({ body: { lease_seconds: { ...serverSetting } } }),
        'POST /api/admin/settings': (init) => {
          const body = JSON.parse(String(init?.body)) as { key: string; expected: unknown; value: unknown };
          if (failReset) {
            return { status: 409, body: { error: 'setting changed concurrently' } };
          }
          if (body.expected !== serverSetting.version) {
            return { status: 409, body: { error: 'setting version mismatch' } };
          }
          serverSetting = {
            value: body.value === null ? serverSetting.startup : Number(body.value),
            startup: 5,
            overridden: body.value !== null,
            version: serverSetting.version + 1,
          };
          return { body: { ...serverSetting } };
        },
      }),
    );

    renderConfigTab();

    const card = (await screen.findAllByText('lease_seconds'))[0].closest('article')!;
    const input = within(card).getByRole('spinbutton') as HTMLInputElement;

    // Admin edits draft (dirty = true, expected frozen at 1).
    fireEvent.change(input, { target: { value: '42' } });
    expect(input.value).toBe('42');

    // Concurrent server update + background refresh arrives (version becomes 2, value 18).
    serverSetting = { value: 18, startup: 5, overridden: true, version: 2 };
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    await act(async () => {
      fireEvent(document, new Event('visibilitychange'));
    });
    expect(await within(card).findByText('v2')).toBeInTheDocument();
    expect(input.value).toBe('42');

    // Admin clicks "恢复启动值" while dirty: MUST send frozen expected = 1 and NOT lose draft on 409.
    fireEvent.click(within(card).getByRole('button', { name: '恢复启动值' }));

    await waitFor(() => {
      const post = calls.find((c) => c.method === 'POST' && c.path === '/api/admin/settings');
      expect(post?.body).toEqual({ key: 'lease_seconds', expected: 1, value: null });
    });
    expect(await within(card).findByText(/409 冲突/)).toBeInTheDocument();
    expect(input.value).toBe('42');

    // Another background refresh while still conflicted/dirty must still keep Admin's draft '42'.
    serverSetting = { value: 19, startup: 5, overridden: true, version: 3 };
    await act(async () => {
      fireEvent(document, new Event('visibilitychange'));
    });
    expect(await within(card).findByText('v3')).toBeInTheDocument();
    expect(input.value).toBe('42');

    // Reload syncs to v3 (19), then a successful reset clears dirty and updates to startup value 5 (v4).
    fireEvent.click(within(card).getByRole('button', { name: '刷新重载' }));
    await waitFor(() => {
      expect(input.value).toBe('19');
    });

    failReset = false;
    fireEvent.change(input, { target: { value: '99' } });
    fireEvent.click(within(card).getByRole('button', { name: '恢复启动值' }));

    await waitFor(() => {
      const successReset = calls
        .filter((c) => c.method === 'POST' && c.path === '/api/admin/settings')
        .find((c) => (c.body as Record<string, unknown>).expected === 3);
      expect(successReset?.body).toEqual({ key: 'lease_seconds', expected: 3, value: null });
    });
    await waitFor(() => {
      expect(input.value).toBe('5');
      expect(within(card).getByText('v4')).toBeInTheDocument();
    });
  });

  it('preserves dirty draft and frozen expected when ControlSettingCard reset fails', async () => {
    const control = {
      key: 'max_concurrency',
      label: '最大并发',
      help: '同时运行的验证任务数',
      value: 8,
      startup: 4,
      overridden: true,
      version: 1,
      integer: true,
    };

    const { calls } = mockHost(
      baseRoutes({
        // Return a snapshot shape so ConfigTab falls back to overview.config.controls (ControlSettingCard).
        '/api/admin/settings': { body: { controls: [control], deployment: [], version: null } },
        'POST /api/admin/settings': { status: 409, body: { error: 'control version conflict' } },
      }),
    );

    const { rerender } = renderConfigTab(makeOverview([control]));

    const card = (await screen.findByText('max_concurrency')).closest('article')!;
    const input = within(card).getByRole('spinbutton') as HTMLInputElement;
    expect(input.value).toBe('8');

    // Admin edits draft (dirty = true, expected frozen at 1).
    fireEvent.change(input, { target: { value: '12' } });
    expect(input.value).toBe('12');

    // Background overview refresh delivers updated control version 2 (value 6).
    const refreshedControl = { ...control, value: 6, version: 2 };
    rerender(
      <MemoryRouter initialEntries={['/admin?tab=config']}>
        <SessionProvider>
          <ToastProvider>
            <ConfirmProvider>
              <ConfigTab
                overview={makeOverview([refreshedControl])}
                overviewReady
                overviewError={null}
                onRefreshOverview={vi.fn()}
              />
            </ConfirmProvider>
          </ToastProvider>
        </SessionProvider>
      </MemoryRouter>,
    );
    expect(input.value).toBe('12');

    // Clicking "恢复启动值" must send frozen expected = 1 and preserve draft '12' after 409.
    fireEvent.click(within(card).getByRole('button', { name: '恢复启动值' }));

    await waitFor(() => {
      const post = calls.find((c) => c.method === 'POST' && c.path === '/api/admin/settings');
      expect(post?.body).toEqual({ key: 'max_concurrency', expected: 1, value: null });
    });
    expect(await within(card).findByText(/409 冲突/)).toBeInTheDocument();
    expect(input.value).toBe('12');
  });
});
