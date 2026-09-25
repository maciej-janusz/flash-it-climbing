import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useState } from 'react';
import type React from 'react';
import { useDragAndDrop } from './useDragAndDrop';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

// jsdom has no layout, so elementFromPoint is stubbed to return a drop cell for the target index.
function hoverOver(index: number) {
  const cell = document.createElement('div');
  cell.dataset.dropIndex = String(index);
  document.elementFromPoint = vi.fn(() => cell);
}

const pointerEvent = () => ({
  pointerType: 'mouse',
  button: 0,
  pointerId: 1,
  clientX: 0,
  clientY: 0,
  currentTarget: { setPointerCapture: vi.fn() },
}) as unknown as React.PointerEvent;

function setup(onReorder: (oldIndex: number, newIndex: number) => Promise<void>) {
  return renderHook(() => {
    const [items, setItems] = useState(['a', 'b', 'c']);
    const dnd = useDragAndDrop(items, setItems, onReorder);
    return { items, ...dnd };
  });
}

function drag(result: ReturnType<typeof setup>['result'], from: number, to: number) {
  act(() => result.current.handlePointerDown(pointerEvent(), from));
  hoverOver(to);
  act(() => result.current.handlePointerMove(pointerEvent()));
}

describe('useDragAndDrop', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tracks the dragged and hovered index while dragging', () => {
    const { result } = setup(vi.fn(async () => {}));

    drag(result, 0, 2);

    expect(result.current.draggedIndex).toBe(0);
    expect(result.current.dragOverIndex).toBe(2);
  });

  it('reorders optimistically and reports old/new index on drop', async () => {
    const onReorder = vi.fn(async () => {});
    const { result } = setup(onReorder);

    drag(result, 0, 2);
    await act(async () => result.current.handlePointerUp());

    expect(result.current.items).toEqual(['b', 'c', 'a']);
    expect(onReorder).toHaveBeenCalledWith(0, 2);
    expect(result.current.draggedIndex).toBeNull();
    expect(result.current.dragOverIndex).toBeNull();
  });

  it('reverts to the original order when the reorder request fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const request = deferred<void>();
    const { result } = setup(() => request.promise);

    drag(result, 0, 2);
    act(() => result.current.handlePointerUp());
    expect(result.current.items).toEqual(['b', 'c', 'a']);

    await act(async () => {
      request.reject(new Error('network'));
      await request.promise.catch(() => {});
    });

    expect(result.current.items).toEqual(['a', 'b', 'c']);
  });

  it('does nothing when dropped on its own position', async () => {
    const onReorder = vi.fn(async () => {});
    const { result } = setup(onReorder);

    drag(result, 1, 1);
    await act(async () => result.current.handlePointerUp());

    expect(onReorder).not.toHaveBeenCalled();
    expect(result.current.items).toEqual(['a', 'b', 'c']);
  });

  it('ignores non-primary mouse buttons', () => {
    const { result } = setup(vi.fn(async () => {}));

    act(() => result.current.handlePointerDown({ ...pointerEvent(), button: 2 } as React.PointerEvent, 0));

    expect(result.current.draggedIndex).toBeNull();
  });

  it('cancel clears the drag without reordering', async () => {
    const onReorder = vi.fn(async () => {});
    const { result } = setup(onReorder);

    drag(result, 0, 2);
    act(() => result.current.handlePointerCancel());
    await act(async () => result.current.handlePointerUp());

    expect(onReorder).not.toHaveBeenCalled();
    expect(result.current.items).toEqual(['a', 'b', 'c']);
  });
});
