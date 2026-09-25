import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useUnreadCount } from './useUnreadCount';

vi.mock('@/lib/api/chatApi', () => ({ chatApi: { getUnreadCount: vi.fn() } }));
import { chatApi } from '@/lib/api/chatApi';

const getUnreadCount = vi.mocked(chatApi.getUnreadCount);
const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('useUnreadCount', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('fetches immediately and then polls every 30s', async () => {
    getUnreadCount.mockResolvedValueOnce(2).mockResolvedValueOnce(5);
    const { result } = renderHook(() => useUnreadCount('u1'));

    await tick(0);
    expect(result.current).toBe(2);

    await tick(30000);
    expect(result.current).toBe(5);
    expect(getUnreadCount).toHaveBeenCalledTimes(2);
  });

  it('does not fetch without a user', async () => {
    const { result } = renderHook(() => useUnreadCount(null));

    await tick(60000);
    expect(result.current).toBe(0);
    expect(getUnreadCount).not.toHaveBeenCalled();
  });

  it('keeps the last count when a poll fails', async () => {
    getUnreadCount.mockResolvedValueOnce(3).mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useUnreadCount('u1'));

    await tick(0);
    await tick(30000);
    expect(result.current).toBe(3);
  });

  it('resets to 0 and stops polling on logout', async () => {
    getUnreadCount.mockResolvedValue(4);
    const { result, rerender } = renderHook(({ userId }) => useUnreadCount(userId), {
      initialProps: { userId: 'u1' as string | null },
    });
    await tick(0);
    expect(result.current).toBe(4);

    rerender({ userId: null });
    await tick(90000);
    expect(result.current).toBe(0);
    expect(getUnreadCount).toHaveBeenCalledTimes(1);
  });
});
