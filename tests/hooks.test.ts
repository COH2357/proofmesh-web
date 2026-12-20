import { createElement } from 'react';
import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useQuery } from '../src/core/hooks';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function changeVisibility(hidden: boolean) {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
  fireEvent(document, new Event('visibilitychange'));
}

afterEach(() => vi.restoreAllMocks());

describe('useQuery', () => {
  it('keeps the newer data when a superseded request resolves after it', async () => {
    const older = deferred<string>();
    const newer = deferred<string>();
    const fetcher = vi.fn<(signal: AbortSignal) => Promise<string>>()
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise);
    const { result } = renderHook(() => useQuery({ key: 'notices', fetcher }));

    changeVisibility(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    changeVisibility(false);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0][0].aborted).toBe(true);

    await act(async () => {
      newer.resolve('new notices');
    });
    expect(result.current).toMatchObject({ data: 'new notices', loading: false, error: null });
    const updatedAt = result.current.updatedAt;

    await act(async () => {
      older.resolve('old notices');
    });
    expect(result.current).toMatchObject({
      data: 'new notices',
      loading: false,
      error: null,
      updatedAt,
    });
  });

  it('keeps revalidating when a superseded request rejects', async () => {
    const older = deferred<string>();
    const newer = deferred<string>();
    const fetcher = vi.fn<(signal: AbortSignal) => Promise<string>>()
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise);
    const { result } = renderHook(() => useQuery({
      key: 'notices', fetcher, initialData: 'cached notices',
    }));

    changeVisibility(false);
    await act(async () => {
      older.reject(new Error('old error'));
    });
    expect(result.current).toMatchObject({ data: 'cached notices', loading: true, error: null });

    const currentError = new Error('current error');
    await act(async () => {
      newer.reject(currentError);
    });
    expect(result.current).toMatchObject({ data: 'cached notices', loading: false });
    expect(result.current.error).toBe(currentError);
  });

  it('aborts the active request and stops reloading on visibility changes after unmount', async () => {
    const pending = deferred<string>();
    const fetcher = vi.fn<(signal: AbortSignal) => Promise<string>>()
      .mockReturnValue(pending.promise);
    const { result, unmount } = renderHook(() => useQuery({ key: 'notices', fetcher }));
    const lastRender = result.current;

    unmount();
    expect(fetcher.mock.calls[0][0].aborted).toBe(true);
    changeVisibility(false);
    expect(fetcher).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve('late notices');
    });
    expect(result.current).toBe(lastRender);
  });

  it('never exposes the previous key payload on the first render after a key change', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const fetcher = vi.fn<(signal: AbortSignal) => Promise<string>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const seen: Array<string | null> = [];

    function Probe({ queryKey }: { queryKey: string }) {
      const { data } = useQuery({ key: queryKey, fetcher });
      seen.push(data);
      return null;
    }

    const { rerender } = render(createElement(Probe, { queryKey: 'task-a' }));
    await act(async () => {
      first.resolve('task A payload');
    });
    expect(seen[seen.length - 1]).toBe('task A payload');

    seen.length = 0;
    await act(async () => {
      rerender(createElement(Probe, { queryKey: 'task-b' }));
    });
    expect(seen[0]).toBeNull();
    expect(seen).not.toContain('task A payload');

    await act(async () => {
      second.resolve('task B payload');
    });
    expect(seen[seen.length - 1]).toBe('task B payload');
  });

  it('does not let an interval poll abort a request before its timeout error surfaces', async () => {
    vi.useFakeTimers();
    try {
      const pending = deferred<string>();
      const fetcher = vi.fn<(signal: AbortSignal) => Promise<string>>()
        .mockReturnValue(pending.promise);
      const { result } = renderHook(() => useQuery({ key: 'health', fetcher, interval: 100 }));

      expect(fetcher).toHaveBeenCalledTimes(1);
      await act(async () => {
        vi.advanceTimersByTime(100);
      });
      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(fetcher.mock.calls[0][0].aborted).toBe(false);

      await act(async () => {
        pending.reject(new Error('request timeout'));
      });
      expect(result.current).toMatchObject({ loading: false });
      expect(result.current.error?.message).toBe('request timeout');
    } finally {
      vi.useRealTimers();
    }
  });
});
