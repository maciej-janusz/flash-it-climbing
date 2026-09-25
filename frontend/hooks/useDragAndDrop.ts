import { useState, useRef, useEffect, useCallback } from 'react';

export function useDragAndDrop<T>(
  items: T[],
  setItems: (items: T[]) => void,
  onReorder: (oldIndex: number, newIndex: number) => Promise<void>
) {
  const [draggedIndex, setDraggedIndexState] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndexState] = useState<number | null>(null);

  const draggedIndexRef = useRef<number | null>(null);
  const dragOverIndexRef = useRef<number | null>(null);
  const itemsRef = useRef<T[]>(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const setDraggedIndex = (index: number | null) => {
    draggedIndexRef.current = index;
    setDraggedIndexState(index);
  };

  const setDragOverIndex = (index: number | null) => {
    dragOverIndexRef.current = index;
    setDragOverIndexState(index);
  };

  const handlePointerDown = (e: React.PointerEvent, index: number, onFocus?: () => void) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggedIndex(index);
    if (onFocus) onFocus();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggedIndexRef.current === null) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const cell = hit?.closest<HTMLElement>('[data-drop-index]');
    if (!cell) return;
    const overIndex = Number(cell.dataset.dropIndex);
    setDragOverIndex(overIndex === draggedIndexRef.current ? null : overIndex);
  };

  const commitDrop = useCallback(async (oldIndex: number, newIndex: number) => {
    // Snapshot before the optimistic update — by the time onReorder rejects, the effect
    // above has already synced itemsRef to the reordered list.
    const previousItems = itemsRef.current;
    const newItems = [...previousItems];
    const [draggedItem] = newItems.splice(oldIndex, 1);
    newItems.splice(newIndex, 0, draggedItem);
    setItems(newItems);

    try {
      await onReorder(oldIndex, newIndex);
    } catch (err) {
      console.error("Failed to reorder:", err);
      setItems(previousItems);
    }
  }, [onReorder, setItems]);

  const handlePointerUp = () => {
    const oldIndex = draggedIndexRef.current;
    const newIndex = dragOverIndexRef.current;
    setDraggedIndex(null);
    setDragOverIndex(null);
    if (oldIndex === null || newIndex === null || oldIndex === newIndex) return;
    commitDrop(oldIndex, newIndex);
  };

  const handlePointerCancel = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return {
    draggedIndex,
    dragOverIndex,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
  };
}
