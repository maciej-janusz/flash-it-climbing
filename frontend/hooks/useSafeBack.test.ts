import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useSafeBack } from './useSafeBack';

const router = { back: vi.fn(), push: vi.fn() };
vi.mock('@/i18n/routing', () => ({ useRouter: () => router }));

function withHistoryLength(length: number) {
  vi.spyOn(window.history, 'length', 'get').mockReturnValue(length);
}

describe('useSafeBack', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    router.back.mockClear();
    router.push.mockClear();
  });

  it('goes back when there is in-app history', () => {
    withHistoryLength(3);
    const { result } = renderHook(() => useSafeBack('/explore'));

    result.current();

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('falls back to the given route when the page was opened directly', () => {
    withHistoryLength(1);
    const { result } = renderHook(() => useSafeBack('/explore'));

    result.current();

    expect(router.push).toHaveBeenCalledWith('/explore');
    expect(router.back).not.toHaveBeenCalled();
  });
});
