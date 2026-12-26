/* Site header: brand, page links, sign-in control and theme switch. */

import { useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { projectApi } from '@/api/config';
import { paths } from '@/api/endpoints';
import { SITE } from '@/config/site';
import { githubBindingState, useSession } from '@/core/session';
import { useSlidingIndicator } from '@/core/useSlidingIndicator';
import { GithubMark, ProofMeshMark } from './icons';
import { GithubAvatar } from './GithubAvatar';
import { ThemeToggle } from './ThemeToggle';
import { WelcomeLink } from './WelcomeLink';

export interface SiteHeaderProps {
  onPrefetchRoute?: (to: string) => void;
}

export function SiteHeader({ onPrefetchRoute }: SiteHeaderProps) {
  const { isAdmin, bootstrap } = useSession();
  const showProjects = projectApi(bootstrap) !== 'disabled';
  const location = useLocation();
  const navRef = useSlidingIndicator<HTMLElement>(
    `${location.pathname}:${isAdmin ? 1 : 0}:${showProjects}`,
  );
  const prefetch = (to: string) => onPrefetchRoute?.(to);

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="ProofMesh 首页">
        <ProofMeshMark size={26} className="brand-mark" />
        <span>ProofMesh</span>
      </Link>
      <nav ref={navRef} className="site-nav sliding-tabs" aria-label="主导航">
        <span className="sliding-indicator" aria-hidden="true" />
        <NavLink to="/" end>
          首页
        </NavLink>
        <NavLink to="/monitor" onPointerEnter={() => prefetch('/monitor')} onFocus={() => prefetch('/monitor')}>
          监控
        </NavLink>
        <NavLink to="/workbench" onPointerEnter={() => prefetch('/workbench')} onFocus={() => prefetch('/workbench')}>
          工作台
        </NavLink>
        {showProjects ? (
          <NavLink to="/projects" onPointerEnter={() => prefetch('/projects')} onFocus={() => prefetch('/projects')}>
            研究项目
          </NavLink>
        ) : null}
        <NavLink to="/notices" onPointerEnter={() => prefetch('/notices')} onFocus={() => prefetch('/notices')}>
          公告
        </NavLink>
        <NavLink to="/join" onPointerEnter={() => prefetch('/join')} onFocus={() => prefetch('/join')}>
          接入
        </NavLink>
        {isAdmin ? (
          <NavLink to="/admin" onPointerEnter={() => prefetch('/admin')} onFocus={() => prefetch('/admin')}>
            管理
          </NavLink>
        ) : null}
      </nav>
      <div className="header-actions">
        <WelcomeLink />
        <a
          className="icon-button repo-link"
          href={SITE.repository}
          target="_blank"
          rel="noreferrer"
          aria-label="ProofMesh GitHub 仓库"
          title="ProofMesh GitHub 仓库"
        >
          <GithubMark />
        </a>
        <AuthControl />
        <ThemeToggle />
      </div>
    </header>
  );
}

/** Waits for the deployment facts before rendering, so a signed-in visitor never
 *  sees the anonymous control flash first (#66).
 *
 *  A member token is accepted by the Host even when GitHub login is available
 *  (local mock identities and CI use this path). Show that connected identity
 *  instead of asking the visitor to sign in again with GitHub. */
function AuthControl() {
  const { bootstrap, bootstrapReady, token } = useSession();
  if (!bootstrapReady) return <span className="auth-placeholder" aria-hidden="true" />;
  if (token) return <TokenAuth />;
  const githubState = githubBindingState(bootstrap);
  if (githubState !== 'anonymous' || bootstrap.github_enabled) return <GithubAuth />;
  return <TokenAuth />;
}

function GithubAuth() {
  const { bootstrap, signOutGithub } = useSession();
  const login = bootstrap.github_username;
  const state = githubBindingState(bootstrap);
  if (!login) {
    if (state === 'bound') {
      return (
        <div className="account-chip">
          <Link to="/account" className="account-name" title="个人中心">
            <span className="account-name-text">已绑定成员</span>
          </Link>
          <button type="button" className="text-button" onClick={() => void signOutGithub()}>
            退出
          </button>
        </div>
      );
    }
    return (
      <a className="button button-primary button-small" href={paths.githubStart()}>
        <GithubMark />
        <span>GitHub 登录</span>
      </a>
    );
  }
  const unbound = state === 'unbound';
  return (
    <div className={unbound ? 'account-chip account-chip-unbound' : 'account-chip'}>
      <Link
        to="/account"
        className="account-name"
        title={unbound ? '个人中心：完成加入团队' : '个人中心'}
      >
        <GithubAvatar login={login} size={18} className="header-avatar" />
        <span className="account-name-text">{login}</span>
        {unbound ? <span className="account-unbound-status"> · 待绑定身份</span> : null}
      </Link>
      <button type="button" className="text-button" onClick={() => void signOutGithub()}>
        退出
      </button>
    </div>
  );
}

/** Member-token sign-in for Hosts that run without GitHub login. */
function TokenAuth() {
  const { token, setToken, health } = useSession();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');

  if (token) {
    return (
      <div className="account-chip">
        <Link to="/account" className="account-name" title="个人中心">
          {health?.member_id || '令牌已连接'}
        </Link>
        <button type="button" className="text-button" onClick={() => setToken('')}>
          退出
        </button>
      </div>
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setToken(draft);
    setDraft('');
    setOpen(false);
  };

  return (
    <div className="token-auth">
      <button
        type="button"
        className="button button-primary button-small"
        aria-expanded={open}
        aria-controls="token-form"
        onClick={() => setOpen((value) => !value)}
      >
        令牌登录
      </button>
      {open ? (
        <form
          id="token-form"
          className="token-form"
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
          }}
          autoComplete="off"
        >
          <label htmlFor="token-input">成员令牌</label>
          <input
            id="token-input"
            type="password"
            value={draft}
            autoComplete="off"
            autoFocus
            required
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit" className="button button-primary button-small">
            连接
          </button>
        </form>
      ) : null}
    </div>
  );
}
