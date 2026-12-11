/* Response shapes for the Host endpoints the web front end reads.
 *
 * Only the fields the UI renders are declared; every Host payload may carry
 * more. Field semantics follow REPORT.md §5 and the Host implementation.
 */

export interface HostRuntime {
  version?: string;
  github_login?: boolean;
  client_artifacts_hosted?: boolean;
}

/** `GET /api/health` — requires a credential; identifies the caller. */
export interface HostHealth {
  role: string;
  roles: string[];
  member_id: string | null;
}

/** `GET /auth/github/session` */
export interface GithubSession {
  login: string | null;
  bound: boolean;
}

/** Deployment facts, from `GET /api/web/bootstrap` or derived by `resolveBootstrap()`. */
export interface BootstrapResponse {
  github_enabled: boolean;
  github_username: string | null;
  github_bound: boolean;
  /** Origin that serves `/install.sh`, `/install.ps1` and `/client.pyz`, if any. */
  installer_origin: string | null;
  version?: string;
}

interface WorkGroup {
  total: number;
}

/** `POST /auth/github/account {}` — summary of the signed-in GitHub account. */
export interface GithubAccount {
  login: string;
  member_id?: string | null;
  /** Member id awaiting admin approval of a legacy-token binding. */
  pending?: string | null;
  roles: string[];
  work?: { solved?: WorkGroup; active?: WorkGroup };
  devices?: unknown[];
}
