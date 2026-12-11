/* Account page — `GET /auth/github/account` (OAuth landing, `#welcome`) and `/account`.
 *
 * Reads the GitHub session summary with `POST /auth/github/account {}`. The Host
 * answers 403 (or 401) without a session and 404 when GitHub login is disabled.
 */

import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ApiError, errorMessage } from '@/api/client';
import { commands, paths } from '@/api/endpoints';
import type { GithubAccount } from '@/api/types';
import { formatInteger } from '@/core/format';
import { useQuery } from '@/core/hooks';
import { useSession } from '@/core/session';
import { GithubMark } from '@/components/icons';

export function AccountPage() {
  const { client, signOutGithub } = useSession();
  const { data: account, error, refresh } = useQuery<GithubAccount>({
    key: 'github-account',
    fetcher: (signal) => commands.githubAccount(client, signal),
  });
  const welcome = useLocation().hash === '#welcome';

  useEffect(() => {
    document.title = '个人中心 · ProofMesh';
  }, []);

  return (
    <div className="account">
      <div className="page-head">
        <h1>个人中心</h1>
      </div>
      {account ? (
        <AccountCard account={account} welcome={welcome} onSignOut={() => void signOutGithub()} />
      ) : error ? (
        <SignedOut error={error} onRetry={refresh} />
      ) : (
        <div className="card skeleton-card" aria-busy="true" />
      )}
    </div>
  );
}

function AccountCard({
  account,
  welcome,
  onSignOut,
}: {
  account: GithubAccount;
  welcome: boolean;
  onSignOut: () => void;
}) {
  const member = account.member_id
    ? account.member_id
    : account.pending
      ? `${account.pending}（待管理员核准）`
      : '尚未绑定';
  return (
    <section className="card account-card" aria-label="GitHub 账号">
      {welcome ? (
        <p className="notice" role="status">
          GitHub 登录成功。
        </p>
      ) : null}
      <div className="account-head">
        <span className="avatar" aria-hidden="true">
          {account.login.slice(0, 1).toUpperCase()}
        </span>
        <div>
          <h2>{account.login}</h2>
          <p className="muted">
            <GithubMark /> GitHub 账号
          </p>
        </div>
      </div>
      <dl className="stats">
        <div className="stat">
          <dt>团队成员</dt>
          <dd>
            <span className="stat-value stat-text">{member}</span>
          </dd>
        </div>
        <div className="stat">
          <dt>角色</dt>
          <dd>
            <span className="stat-value stat-text">{(account.roles ?? []).join('、') || '尚未分配'}</span>
          </dd>
        </div>
        <div className="stat">
          <dt>已解决节点</dt>
          <dd>
            <span className="stat-value">{formatInteger(account.work?.solved?.total ?? 0)}</span>
          </dd>
        </div>
        <div className="stat">
          <dt>进行中</dt>
          <dd>
            <span className="stat-value">{formatInteger(account.work?.active?.total ?? 0)}</span>
          </dd>
        </div>
        <div className="stat">
          <dt>已授权设备</dt>
          <dd>
            <span className="stat-value">{formatInteger(account.devices?.length ?? 0)}</span>
          </dd>
        </div>
      </dl>
      <div className="actions">
        <Link className="button button-small" to="/">
          返回首页
        </Link>
        <button type="button" className="button button-small button-quiet" onClick={onSignOut}>
          退出登录
        </button>
      </div>
    </section>
  );
}

function SignedOut({ error, onRetry }: { error: Error; onRetry: () => void }) {
  if (error instanceof ApiError && error.status === 404) {
    return (
      <section className="card empty-state">
        <p>此 Host 未开启 GitHub 登录。</p>
        <Link className="button button-small" to="/">
          返回首页
        </Link>
      </section>
    );
  }
  if (error instanceof ApiError && error.unauthorized) {
    return (
      <section className="card empty-state">
        <p>尚未登录，或 GitHub 会话已过期。</p>
        <a className="button button-primary button-small" href={paths.githubStart()}>
          <GithubMark />
          <span>使用 GitHub 登录</span>
        </a>
      </section>
    );
  }
  return (
    <section className="card empty-state" role="alert">
      <p>暂时无法读取账号信息：{errorMessage(error)}</p>
      <button type="button" className="button button-small" onClick={onRetry}>
        重试
      </button>
    </section>
  );
}
