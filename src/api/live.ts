/* Shape of `GET /api/cluster/live` as consumed by the landing page and the
 * monitor.
 *
 * Only aggregate fields are declared on purpose: the snapshot also lists member
 * names and verifier worker ids (`online.*.members`, `leaderboards.*`,
 * `alerts[].message`), and the UI must never render those. Everything is
 * optional because a protected Host may return a redacted public snapshot.
 */

export interface LiveRoleCounts {
  planner?: number;
  prover?: number;
  verifier?: number;
  researcher?: number;
}

export interface LiveCapacityTier {
  workers?: number;
  free_slots?: number;
  queued?: number;
}

export interface LiveVerifiers {
  busy_slots?: number;
  total_slots?: number;
  online_workers?: number;
  total_workers?: number;
  capacity?: Record<string, LiveCapacityTier>;
  queued?: { count?: number };
  queue_wait_ms?: { p95?: number };
}

export interface LiveOnline {
  total_nodes?: number;
  window_seconds?: number;
  role_counts?: LiveRoleCounts;
  provers?: { active_leased_nodes?: number };
  verifiers?: LiveVerifiers;
}

export interface LiveOutcomes {
  tasks_total?: number;
  tasks_active?: number;
  tasks_merged?: number;
  open_nodes?: number;
  leased_nodes?: number;
  needs_replan_nodes?: number;
  verified_leaves?: number;
  accepted_decompositions?: number;
  verified_lines?: number;
  assisted_handoffs?: number;
}

export interface LiveRuntime {
  version?: string;
  server_time?: number;
  uptime_seconds?: number;
  verify_runs_total?: number;
  verify_runs_passed?: number;
  verify_pass_rate_pct?: number;
  total_compile_seconds?: number;
  total_active_minutes?: number;
}

export interface LiveTokens {
  self_reported_total?: number;
}

export interface LiveVerificationRun {
  run_id?: number | string;
  ok?: boolean;
  tier?: string;
  duration_ms?: number;
}

export interface LiveTaskRow {
  status?: string;
}

export interface LiveAlert {
  code?: string;
  severity?: string;
}

export interface LiveSnapshot {
  maintenance?: boolean;
  online?: LiveOnline;
  outcomes?: LiveOutcomes;
  runtime?: LiveRuntime;
  tokens?: LiveTokens;
  tasks_summary?: LiveTaskRow[];
  recent_activity?: { recent_verifications?: LiveVerificationRun[] };
  alerts?: LiveAlert[];
}
