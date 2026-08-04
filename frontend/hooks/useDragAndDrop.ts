import { useState, useRef, useEffect } from 'react';

export function useDragAndDrop<T>(
  items: T[], 
  setItems: (items: T[]) => void, 
  onReorder: (oldIndex: number, newIndex: number) => Promise<void>
) {
  const [draggedIndex, setDraggedIndexState] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  
  const draggedIndexRef = useRef<number | null>(null);
  const itemsRef = useRef<T[]>(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const setDraggedIndex = (index: number | null) => {
    draggedIndexRef.current = index;
    setDraggedIndexState(index);
  };

  const handleDragStart = (e: React.DragEvent, index: number, onFocus?: () => void) => {
    setDraggedIndex(index);
    if (onFocus) onFocus();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedIndexRef.current === null) return;
    if (draggedIndexRef.current !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = async (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndexRef.current === null || draggedIndexRef.current === index) return;

    const oldIndex = draggedIndexRef.current;
    const newIndex = index;

    const newItems = [...itemsRef.current];
    const [draggedItem] = newItems.splice(oldIndex, 1);
    newItems.splice(newIndex, 0, draggedItem);

    setItems(newItems);
    setDraggedIndex(null);
    setDragOverIndex(null);

    try {
      await onReorder(oldIndex, newIndex);
    } catch (err) {
      console.error("Failed to reorder:", err);
      // Revert if failed
      setItems(itemsRef.current);
    }
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return {
    draggedIndex,
    dragOverIndex,
    handleDragStart,
    handleDragOver,
    handleDrop,
    handleDragEnd,
  };
}
