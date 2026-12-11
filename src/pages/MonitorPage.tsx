/* Monitor: a quiet read-out of the public cluster snapshot.
 *
 * Privacy rule: only aggregate counters are rendered. The snapshot also carries
 * member names and verifier worker ids (and alert messages that embed them);
 * none of those fields are read here — alerts are shown by code only.
 */

import { useEffect, useId, type ReactNode } from 'react';
import { errorMessage } from '@/api/client';
import { POLL_INTERVAL_MS } from '@/api/config';
import type {
  LiveAlert,
  LiveCapacityTier,
  LiveSnapshot,
  LiveTaskRow,
  LiveVerificationRun,
} from '@/api/live';
import {
  formatClock,
  formatCompact,
  formatDuration,
  formatInteger,
  formatMillis,
  formatPercent,
} from '@/core/format';
import { useLiveSnapshot } from '@/core/live';

export function MonitorPage() {
  const { data, error, refresh } = useLiveSnapshot();

  useEffect(() => {
    document.title = '集群监控 · ProofMesh';
  }, []);

  return (
    <div className="monitor">
      <div className="page-head">
        <h1>集群监控</h1>
        <SyncStatus snapshot={data} failed={Boolean(error)} onRetry={refresh} />
      </div>
      {data?.maintenance ? (
        <p className="notice" role="status">
          Host 正在维护，部分数据可能暂停更新。
        </p>
      ) : null}
      {data ? (
        <MonitorBody snapshot={data} />
      ) : error ? (
        <div className="card empty-state" role="alert">
          <p>暂时无法读取集群快照：{errorMessage(error)}</p>
          <button type="button" className="button button-small" onClick={refresh}>
            重试
          </button>
        </div>
      ) : (
        <div className="monitor-grid" aria-busy="true">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="card skeleton-card" />
          ))}
        </div>
      )}
    </div>
  );
}

function SyncStatus({
  snapshot,
  failed,
  onRetry,
}: {
  snapshot: LiveSnapshot | null;
  failed: boolean;
  onRetry: () => void;
}) {
  if (!snapshot) {
    return (
      <p className="sync-status" data-state={failed ? 'error' : 'loading'} role="status">
        <span className="pulse" aria-hidden="true" />
        {failed ? '连接失败' : '正在连接 Host…'}
      </p>
    );
  }
  return (
    <p className="sync-status" data-state={failed ? 'stale' : 'live'} role="status">
      <span className="pulse" aria-hidden="true" />
      {failed ? '刷新失败，显示上次数据' : '实时'}
      <span className="dot-sep" aria-hidden="true">·</span>
      更新于 {formatClock(snapshot.runtime?.server_time)}
      <span className="dot-sep" aria-hidden="true">·</span>每 {POLL_INTERVAL_MS / 1000} 秒刷新
      {failed ? (
        <button type="button" className="text-button" onClick={onRetry}>
          重试
        </button>
      ) : null}
    </p>
  );
}

function MonitorBody({ snapshot }: { snapshot: LiveSnapshot }) {
  const online = snapshot.online;
  const roles = online?.role_counts;
  const outcomes = snapshot.outcomes;
  const runtime = snapshot.runtime;
  const verifiers = online?.verifiers;
  const windowMinutes = Math.round((online?.window_seconds ?? 300) / 60);

  return (
    <div className="monitor-grid">
      <Panel title="在线" wide>
        <dl className="stats">
          <Stat label="在线参与" value={formatInteger(online?.total_nodes)} hint={`近 ${windowMinutes} 分钟`} emphasis />
          <Stat
            label="Prover"
            value={formatInteger(roles?.prover)}
            hint={`领取中 ${formatInteger(online?.provers?.active_leased_nodes)} 个节点`}
          />
          <Stat label="Verifier" value={formatInteger(roles?.verifier)} />
          <Stat label="Planner" value={formatInteger(roles?.planner)} />
          <Stat label="Researcher" value={formatInteger(roles?.researcher)} />
        </dl>
      </Panel>

      <Panel title="任务">
        <dl className="stats">
          <Stat label="任务总数" value={formatInteger(outcomes?.tasks_total)} />
          <Stat label="进行中" value={formatInteger(outcomes?.tasks_active)} />
          <Stat label="已合并" value={formatInteger(outcomes?.tasks_merged)} />
          <Stat
            label="待认领节点"
            value={formatInteger(outcomes?.open_nodes)}
            hint={`已领取 ${formatInteger(outcomes?.leased_nodes)}`}
          />
        </dl>
        <TaskStatusBar tasks={snapshot.tasks_summary ?? []} />
      </Panel>

      <Panel title="成果">
        <dl className="stats">
          <Stat label="已验证叶子" value={formatInteger(outcomes?.verified_leaves)} />
          <Stat label="采纳拆分" value={formatInteger(outcomes?.accepted_decompositions)} />
          <Stat label="验证代码" value={formatCompact(outcomes?.verified_lines)} hint="行" />
          <Stat label="协助交接" value={formatInteger(outcomes?.assisted_handoffs)} />
        </dl>
      </Panel>

      <Panel title="验证集群" wide>
        <dl className="stats">
          <Stat
            label="验证通过率"
            value={formatPercent(runtime?.verify_pass_rate_pct)}
            hint={`${formatInteger(runtime?.verify_runs_passed)} / ${formatInteger(runtime?.verify_runs_total)} 次`}
          />
          <Stat
            label="在线 Worker"
            value={formatInteger(verifiers?.online_workers)}
            hint={`已登记 ${formatInteger(verifiers?.total_workers)}`}
          />
          <Stat
            label="槽位占用"
            value={`${formatInteger(verifiers?.busy_slots)} / ${formatInteger(verifiers?.total_slots)}`}
          />
          <Stat
            label="排队任务"
            value={formatInteger(verifiers?.queued?.count)}
            hint={`等待 p95 ${formatMillis(verifiers?.queue_wait_ms?.p95)}`}
          />
        </dl>
        <div className="verifier-detail">
          <CapacityTable capacity={verifiers?.capacity} />
          <RecentRuns runs={snapshot.recent_activity?.recent_verifications ?? []} />
        </div>
      </Panel>

      <Panel title="运行">
        <dl className="stats">
          <Stat label="Host 版本" value={runtime?.version ? `v${runtime.version}` : '—'} />
          <Stat label="本次运行" value={formatDuration(runtime?.uptime_seconds)} />
          <Stat label="累计编译" value={formatDuration(runtime?.total_compile_seconds)} />
          <Stat
            label="累计活跃"
            value={formatDuration(
              typeof runtime?.total_active_minutes === 'number' ? runtime.total_active_minutes * 60 : null,
            )}
          />
          <Stat label="自报 Token" value={formatCompact(snapshot.tokens?.self_reported_total)} />
        </dl>
      </Panel>

      <Panel title="提醒">
        <AlertList alerts={snapshot.alerts ?? []} needsReplan={outcomes?.needs_replan_nodes} />
      </Panel>
    </div>
  );
}

function Panel({ title, wide = false, children }: { title: string; wide?: boolean; children: ReactNode }) {
  const headingId = useId();
  return (
    <section className={wide ? 'card panel panel-wide' : 'card panel'} aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  hint,
  emphasis = false,
}: {
  label: string;
  value: string;
  hint?: string;
  emphasis?: boolean;
}) {
  return (
    <div className={emphasis ? 'stat stat-emphasis' : 'stat'}>
      <dt>{label}</dt>
      <dd>
        <span className="stat-value">{value}</span>
        {hint ? <small>{hint}</small> : null}
      </dd>
    </div>
  );
}

/* ------------------------------- task statuses ------------------------------ */

const TASK_STATUS: Record<string, { label: string; tone: string }> = {
  ACTIVE: { label: '进行中', tone: 'flesh' },
  MERGED: { label: '已合并', tone: 'skin' },
  PREFLIGHT_PASSED: { label: '预检通过', tone: 'skin' },
  PREFLIGHT_FAILED: { label: '预检失败', tone: 'pit' },
  MERGE_FAILED: { label: '合并失败', tone: 'pit' },
  ARCHIVED: { label: '已归档', tone: 'muted' },
};

export function taskStatusCounts(tasks: LiveTaskRow[]): Array<{ status: string; count: number }> {
  const counts = new Map<string, number>();
  for (const task of tasks) {
    const status = task.status || 'UNKNOWN';
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count);
}

function TaskStatusBar({ tasks }: { tasks: LiveTaskRow[] }) {
  const counts = taskStatusCounts(tasks);
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  if (!total) return <p className="muted">暂无任务</p>;
  return (
    <figure className="status-bar">
      <div className="bar" aria-hidden="true">
        {counts.map(({ status, count }) => (
          <span
            key={status}
            data-tone={TASK_STATUS[status]?.tone ?? 'muted'}
            style={{ flexGrow: count }}
          />
        ))}
      </div>
      <figcaption>
        <ul className="legend">
          {counts.map(({ status, count }) => (
            <li key={status} data-tone={TASK_STATUS[status]?.tone ?? 'muted'}>
              {TASK_STATUS[status]?.label ?? status} {formatInteger(count)}
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

/* ------------------------------ verifier detail ----------------------------- */

function CapacityTable({ capacity }: { capacity?: Record<string, LiveCapacityTier> }) {
  const tiers = Object.entries(capacity ?? {});
  if (!tiers.length) return null;
  return (
    <table className="capacity">
      <caption>各验证档位</caption>
      <thead>
        <tr>
          <th scope="col">档位</th>
          <th scope="col">Worker</th>
          <th scope="col">空闲槽位</th>
          <th scope="col">排队</th>
        </tr>
      </thead>
      <tbody>
        {tiers.map(([tier, row]) => (
          <tr key={tier} data-idle={row.workers ? undefined : 'true'}>
            <th scope="row">{tier}</th>
            <td>{formatInteger(row.workers)}</td>
            <td>{formatInteger(row.free_slots)}</td>
            <td>{formatInteger(row.queued)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RecentRuns({ runs }: { runs: LiveVerificationRun[] }) {
  if (!runs.length) return null;
  const ordered = [...runs].reverse();
  const passed = runs.filter((run) => run.ok).length;
  const longest = Math.max(...runs.map((run) => run.duration_ms ?? 0), 1);
  return (
    <figure className="recent-runs">
      <figcaption>
        <span>最近 {runs.length} 次验证</span>
        <span className="run-legend">
          <span data-ok="true">通过 {passed}</span>
          <span data-ok="false">失败 {runs.length - passed}</span>
        </span>
      </figcaption>
      <div className="run-strip" aria-hidden="true">
        {ordered.map((run, index) => {
          const ratio = Math.log1p(run.duration_ms ?? 0) / Math.log1p(longest);
          return (
            <span
              key={run.run_id ?? index}
              data-ok={run.ok ? 'true' : 'false'}
              style={{ height: `${Math.max(14, Math.round(ratio * 100))}%` }}
              title={`${run.tier ?? ''} · ${run.ok ? '通过' : '失败'} · ${formatMillis(run.duration_ms)}`}
            />
          );
        })}
      </div>
    </figure>
  );
}

/* ---------------------------------- alerts ---------------------------------- */

/* Fixed copy per Host alert code (pm-service live/snapshot.rs). The Host's own
 * messages are never shown: several embed worker ids or member names. */
const ALERT_LABELS: Record<string, string> = {
  VERIFIER_QUORUM_CONFLICT: '部分正式检查的副本结果不一致，待复核',
  MODULE_BUILD_PENDING: '验证作业正在等待依赖模块构建',
  WORKER_OUTDATED: '部分验证节点有可用升级',
  PENDING_REPLAN_PROPOSALS: '有重拆提案待审批',
  VERIFIER_CAPACITY_EXHAUSTED: '部分验证档位暂无空闲槽位',
  VERIFIER_BACKLOG: '验证作业积压，需要更多 Verifier',
  EXPIRING_LEASES: '部分节点租约即将到期',
};

export function alertLabel(alert: LiveAlert, needsReplan?: number): string {
  const code = alert.code ?? '';
  if (code === 'NEEDS_REPLAN') {
    return typeof needsReplan === 'number'
      ? `${formatInteger(needsReplan)} 个节点等待 Planner 重规划`
      : '有节点等待 Planner 重规划';
  }
  if (ALERT_LABELS[code]) return ALERT_LABELS[code];
  return /^[A-Z0-9_]+$/.test(code) ? `集群提醒 ${code}` : '集群提醒';
}

function AlertList({ alerts, needsReplan }: { alerts: LiveAlert[]; needsReplan?: number }) {
  if (!alerts.length) return <p className="muted">一切正常</p>;
  return (
    <ul className="alerts">
      {alerts.map((alert, index) => (
        <li key={`${alert.code ?? 'alert'}-${index}`} data-severity={alert.severity ?? 'info'}>
          {alertLabel(alert, needsReplan)}
        </li>
      ))}
    </ul>
  );
}
