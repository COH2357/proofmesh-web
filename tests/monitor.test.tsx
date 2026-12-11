import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { alertLabel, taskStatusCounts } from '../src/pages/MonitorPage';
import { SECRET_MARKERS, mockHost, sampleSnapshot } from './helpers';

function anonymousHost(live: { status?: number; body?: unknown }) {
  return {
    'GET /api/web/bootstrap': { status: 401, body: {} },
    '/api/runtime': { body: { github_login: true } },
    '/auth/github/session': { body: { login: null, bound: false } },
    '/api/cluster/live?public=1': live,
  };
}

function renderMonitor() {
  window.history.pushState({}, '', '/monitor');
  return render(<App />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('monitor page', () => {
  it('renders aggregate counters from the public snapshot', async () => {
    mockHost(anonymousHost({ body: sampleSnapshot() }));
    renderMonitor();

    expect(screen.getByRole('heading', { level: 1, name: '集群监控' })).toBeInTheDocument();
    const online = await screen.findByRole('region', { name: '在线' });
    expect(within(online).getByText('44')).toBeInTheDocument();
    expect(within(online).getByText('领取中 28 个节点')).toBeInTheDocument();

    const tasks = screen.getByRole('region', { name: '任务' });
    expect(within(tasks).getByText('368')).toBeInTheDocument();
    expect(within(tasks).getByText('进行中 2')).toBeInTheDocument();
    expect(within(tasks).getByText('已合并 1')).toBeInTheDocument();

    expect(within(screen.getByRole('region', { name: '成果' })).getByText('2,251')).toBeInTheDocument();
    const verifiers = screen.getByRole('region', { name: '验证集群' });
    expect(within(verifiers).getByText('48.8%')).toBeInTheDocument();
    expect(within(verifiers).getByText('1 / 17')).toBeInTheDocument();
    expect(within(verifiers).getByRole('rowheader', { name: 'L1' })).toBeInTheDocument();
    expect(within(verifiers).getByText('最近 2 次验证')).toBeInTheDocument();
    expect(within(verifiers).getByText('通过 1')).toBeInTheDocument();
    expect(within(verifiers).getByText('失败 1')).toBeInTheDocument();

    const alerts = screen.getByRole('region', { name: '提醒' });
    expect(within(alerts).getByText('部分验证节点有可用升级')).toBeInTheDocument();
    expect(within(alerts).getByText('8 个节点等待 Planner 重规划')).toBeInTheDocument();
    expect(screen.getByText('v3.0.0')).toBeInTheDocument();
  });

  it('never renders member names, worker ids or raw alert messages', async () => {
    mockHost(anonymousHost({ body: sampleSnapshot() }));
    const { container } = renderMonitor();
    await screen.findByText('2,251');
    const html = container.innerHTML;
    for (const marker of SECRET_MARKERS) expect(html).not.toContain(marker);
    expect(html).not.toContain('验证节点可升级：');
  });

  it('shows a retryable error when the snapshot cannot be read', async () => {
    mockHost(anonymousHost({ status: 503, body: { error: 'Host 正在重载配置' } }));
    renderMonitor();
    expect(await screen.findByText('暂时无法读取集群快照：Host 正在重载配置')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重试' })).toBeInTheDocument();
  });

  it('flags Host maintenance', async () => {
    mockHost(anonymousHost({ body: { ...sampleSnapshot(), maintenance: true } }));
    renderMonitor();
    expect(await screen.findByText('Host 正在维护，部分数据可能暂停更新。')).toBeInTheDocument();
  });
});

describe('monitor helpers', () => {
  it('counts task statuses, largest first', () => {
    expect(taskStatusCounts([{ status: 'MERGED' }, { status: 'ACTIVE' }, { status: 'ACTIVE' }, {}])).toEqual([
      { status: 'ACTIVE', count: 2 },
      { status: 'MERGED', count: 1 },
      { status: 'UNKNOWN', count: 1 },
    ]);
  });

  it('labels alerts by code only', () => {
    expect(alertLabel({ code: 'NEEDS_REPLAN' })).toBe('有节点等待 Planner 重规划');
    expect(alertLabel({ code: 'EXPIRING_LEASES' })).toBe('部分节点租约即将到期');
    expect(alertLabel({ code: 'CAPACITY_LOW' })).toBe('集群提醒 CAPACITY_LOW');
    expect(alertLabel({ code: '<script>' })).toBe('集群提醒');
    expect(alertLabel({})).toBe('集群提醒');
  });
});
