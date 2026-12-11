/* The Host surface consumed by the web front end.
 *
 * Every network call and every Host link goes through this module — it is the
 * frontend/backend seam and the only place that knows a URL. Payload details
 * are documented in REPORT.md §5.
 */

import type { LiveSnapshot } from './live';
import type {
  BootstrapResponse,
  GithubAccount,
  GithubSession,
  HostHealth,
  HostRuntime,
} from './types';

export const paths = {
  bootstrap: () => '/api/web/bootstrap',
  runtime: () => '/api/runtime',
  health: () => '/api/health',
  clusterLive: (publicView = false) => `/api/cluster/live${publicView ? '?public=1' : ''}`,
  githubSession: () => '/auth/github/session',
  githubStart: () => '/auth/github/start',
  githubAccount: () => '/auth/github/account',
  githubLogout: () => '/auth/github/logout',
  installSh: () => '/install.sh',
  installPs1: () => '/install.ps1',
} as const;

export interface Reader {
  get<T>(path: string, options?: { signal?: AbortSignal }): Promise<T>;
}

export interface Writer {
  post<T>(path: string, body?: unknown, options?: { signal?: AbortSignal }): Promise<T>;
}

export const reads = {
  bootstrap: (api: Reader) => api.get<Partial<BootstrapResponse>>(paths.bootstrap()),
  runtime: (api: Reader) => api.get<HostRuntime>(paths.runtime()),
  health: (api: Reader) => api.get<HostHealth>(paths.health()),
  clusterLive: (api: Reader, publicView: boolean, signal?: AbortSignal) =>
    api.get<LiveSnapshot>(paths.clusterLive(publicView), { signal }),
  githubSession: (api: Reader) => api.get<GithubSession>(paths.githubSession()),
};

export const commands = {
  /** `POST /auth/github/account {}` reads the account summary of the GitHub session. */
  githubAccount: (api: Writer, signal?: AbortSignal) =>
    api.post<GithubAccount>(paths.githubAccount(), {}, { signal }),
  logoutGithub: (api: Writer) => api.post<unknown>(paths.githubLogout(), {}),
};
