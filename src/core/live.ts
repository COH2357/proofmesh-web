/* Shared read of the cluster snapshot (`GET /api/cluster/live`).
 *
 * Anonymous visitors read the public scope, signed-in callers the member scope.
 * Both are the same resource, so the request identity only changes when the
 * user changes credentials (authEpoch); when the boot-time identity resolves
 * after first paint, the snapshot is revalidated in place instead of being
 * cleared and rebuilt (#66).
 */

import { useEffect, useRef } from 'react';
import { POLL_INTERVAL_MS } from '@/api/config';
import { reads } from '@/api/endpoints';
import type { LiveSnapshot } from '@/api/live';
import { useQuery, type QueryResult } from './hooks';
import { useSession } from './session';

export function useLiveSnapshot(): QueryResult<LiveSnapshot> {
  const { client, connected, authEpoch } = useSession();
  const query = useQuery<LiveSnapshot>({
    key: `cluster-live:${authEpoch}`,
    interval: POLL_INTERVAL_MS,
    fetcher: (signal) => reads.clusterLive(client, !connected, signal),
  });

  const { refresh } = query;
  const connectedRef = useRef(connected);
  useEffect(() => {
    if (connectedRef.current === connected) return;
    connectedRef.current = connected;
    refresh();
  }, [connected, refresh]);

  return query;
}
