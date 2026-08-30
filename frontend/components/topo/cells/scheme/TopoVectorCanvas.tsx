"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { TopoPoint, TopoScheme } from "@/types/topo";
import { useTouchScrollLock } from "@/hooks/useTouchScrollLock";

type TopoVectorCanvasProps = {
  scheme: TopoScheme;
  activeRouteId: string | null;
  onUpdateLine: (lineId: string, newPoints: TopoPoint[]) => void;
  onFinishDrawing: () => void;
};

export type TopoVectorCanvasHandle = {
  undoLastPoint: () => void;
};

export const TopoVectorCanvas = forwardRef<TopoVectorCanvasHandle, TopoVectorCanvasProps>(function TopoVectorCanvas(
  { scheme, activeRouteId, onUpdateLine, onFinishDrawing },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [mousePos, setMousePos] = useState<TopoPoint | null>(null);
  const [draggedPointIndex, setDraggedPointIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [tempPoints, setTempPoints] = useState<TopoPoint[] | null>(null);
  // Mirrors "a point is being dragged" for the touch-scroll-lock listener: set
  // synchronously alongside setDraggedPointIndex so the first touchmove of a drag is
  // caught without waiting on a React re-render (see useTouchScrollLock).
  const isDraggingPointRef = useRef(false);

  const activeLine = scheme.lines.find(l => l.id === activeRouteId);
  const currentPointsRef = useRef<TopoPoint[]>([]);

  // Sync tempPoints when activeRouteId changes or activeLine points change from outside
  useEffect(() => {
    if (activeLine && draggedPointIndex === null) {
      setTempPoints(activeLine.points);
      currentPointsRef.current = activeLine.points;
    } else if (!activeLine) {
      setTempPoints(null);
      currentPointsRef.current = [];
    } else if (tempPoints) {
      currentPointsRef.current = tempPoints;
    }
  }, [activeLine, activeRouteId, draggedPointIndex, tempPoints]);

  // Only blocks page scroll while an existing point is actually being dragged —
  // click-to-add-point isn't a drag and must not block it.
  useTouchScrollLock(containerRef, isDraggingPointRef);

  const undoLastPoint = useCallback(() => {
    if (!activeRouteId) return;
    const currentPoints = currentPointsRef.current;
    if (currentPoints.length === 0) return;
    const newPoints = currentPoints.slice(0, -1);
    setTempPoints(newPoints);
    onUpdateLine(activeRouteId, newPoints);
  }, [activeRouteId, onUpdateLine]);

  useImperativeHandle(ref, () => ({ undoLastPoint }), [undoLastPoint]);

  useEffect(() => {
    if (!activeRouteId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore keypresses if the user is typing in an input field somewhere else
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === "Enter") {
        e.preventDefault();
        onFinishDrawing();
      } else if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        undoLastPoint();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeRouteId, onFinishDrawing, undoLastPoint]);

  // Hover / next-segment preview only — dragging an existing point is handled by that
  // point's own pointer-captured handlers below, so this bails out while a drag is live.
  const handleContainerPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!activeRouteId || !activeLine) {
      if (mousePos) setMousePos(null);
      return;
    }
    if (draggedPointIndex !== null) return;

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      setMousePos({ x, y });
    }
  };

  const handleContainerPointerLeave = () => {
    setMousePos(null);
  };

  const handleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!activeRouteId || !activeLine) return;
    if (isDragging) return; // We just dragged, so ignore click

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;

      const currentPoints = tempPoints ?? activeLine.points;
      const newPoints = [...currentPoints, { x, y }];
      setTempPoints(newPoints);
      onUpdateLine(activeRouteId, newPoints);
    }
  };

  const handleContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!activeRouteId || !activeLine) return;
    e.preventDefault();
    undoLastPoint();
  };

  // Pointer capture keeps move/up targeted at the point that started the drag, wherever
  // the finger/cursor physically goes — same technique as useDragAndDrop's grip handle,
  // and required for touch since a dragging finger isn't guaranteed to stay over this
  // circle on every move event.
  const handlePointerDownOnPoint = (e: ReactPointerEvent<SVGCircleElement>, index: number) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingPointRef.current = true;
    setDraggedPointIndex(index);
    setIsDragging(false);
  };

  const handlePointDrag = (e: ReactPointerEvent<SVGCircleElement>) => {
    if (draggedPointIndex === null || !tempPoints || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    setIsDragging(true);
    setMousePos({ x, y });
    const newPoints = [...tempPoints];
    newPoints[draggedPointIndex] = { x, y };
    setTempPoints(newPoints);
  };

  const handlePointDragEnd = () => {
    isDraggingPointRef.current = false;
    if (draggedPointIndex !== null && activeRouteId) {
      if (isDragging && tempPoints) {
        onUpdateLine(activeRouteId, tempPoints);
      }
      setDraggedPointIndex(null);

      // Delay resetting isDragging to prevent triggering a click immediately
      setTimeout(() => {
        setIsDragging(false);
      }, 0);
    }
  };

  const handlePointDragCancel = () => {
    isDraggingPointRef.current = false;
    setDraggedPointIndex(null);
    setIsDragging(false);
  };

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 w-full h-full z-10 ${activeRouteId ? (draggedPointIndex !== null ? 'cursor-grabbing' : 'cursor-crosshair') : 'cursor-default'}`}
      // Only locked while an existing point is actually being dragged — new-point
      // placement is a click, not a drag, so the page must stay scrollable/pannable in
      // between taps even while a route is active (see useTouchScrollLock below, which
      // has the same scope for the JS-level preventDefault backstop).
      style={{ touchAction: draggedPointIndex !== null ? 'none' : 'auto' }}
      onPointerMove={handleContainerPointerMove}
      onPointerLeave={handleContainerPointerLeave}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
    >
      <svg className="w-full h-full">
        {scheme.lines.map((line) => {
          const isActive = line.id === activeRouteId;
          const color = "var(--flash-primary, #F25C05)";
          const strokeWidth = isActive ? 4 : 2;
          const opacity = activeRouteId && !isActive ? 0.3 : 1;
          const isFaded = activeRouteId && !isActive;

          const renderPoints = isActive ? (tempPoints ?? line.points) : line.points;

          if (renderPoints.length === 0) return null;

          return (
            <g key={line.id} style={{ opacity }}>
              {/* Draw Lines instead of Path because Path 'd' attribute does not support percentages */}
              {renderPoints.map((p, i) => {
                if (i === renderPoints.length - 1) return null;
                const nextP = renderPoints[i + 1];
                return (
                  <g key={`segment-${i}`}>
                    <line
                      x1={`${p.x * 100}%`}
                      y1={`${p.y * 100}%`}
                      x2={`${nextP.x * 100}%`}
                      y2={`${nextP.y * 100}%`}
                      stroke={color}
                      strokeWidth={strokeWidth + 4}
                      strokeLinecap="round"
                      opacity={0.3}
                      style={{ pointerEvents: 'none' }}
                    />
                    <line
                      x1={`${p.x * 100}%`}
                      y1={`${p.y * 100}%`}
                      x2={`${nextP.x * 100}%`}
                      y2={`${nextP.y * 100}%`}
                      stroke={color}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      style={{ pointerEvents: 'none' }}
                    />
                  </g>
                );
              })}

              {isActive && renderPoints.map((p, i) => (
                <circle
                  key={i}
                  cx={`${p.x * 100}%`}
                  cy={`${p.y * 100}%`}
                  r={draggedPointIndex === i ? 7 : 5}
                  fill={draggedPointIndex === i ? color : "white"}
                  stroke={color}
                  strokeWidth={2}
                  className="cursor-grab hover:scale-125 transition-transform origin-center"
                  style={{ pointerEvents: 'auto', touchAction: 'none', transformOrigin: `${p.x * 100}% ${p.y * 100}%` }}
                  onPointerDown={(e) => handlePointerDownOnPoint(e, i)}
                  onPointerMove={handlePointDrag}
                  onPointerUp={handlePointDragEnd}
                  onPointerCancel={handlePointDragCancel}
                  onClick={(e) => e.stopPropagation()} // Prevent adding new point when clicking circle
                />
              ))}

              {/* Label drawn ON the first point */}
              {renderPoints.length > 0 && (
                <svg
                  x={`${renderPoints[0].x * 100}%`}
                  y={`${renderPoints[0].y * 100}%`}
                  style={{ overflow: 'visible', pointerEvents: 'none' }}
                >
                  {/* Label Rect */}
                  <rect
                    x={-14}
                    y={-10}
                    width={28}
                    height={20}
                    rx={6}
                    fill="rgba(0,0,0,0.8)"
                    stroke={color}
                    strokeWidth={1.5}
                  />
                  {/* Label Text */}
                  <text
                    x={0}
                    y={4}
                    fill={isFaded ? "rgba(255,255,255,0.7)" : "white"}
                    fontSize="12px"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {line.number}
                  </text>
                </svg>
              )}
            </g>
          );
        })}

        {activeRouteId && activeLine && tempPoints && tempPoints.length > 0 && mousePos && draggedPointIndex === null && (
          <line
            x1={`${tempPoints[tempPoints.length - 1].x * 100}%`}
            y1={`${tempPoints[tempPoints.length - 1].y * 100}%`}
            x2={`${mousePos.x * 100}%`}
            y2={`${mousePos.y * 100}%`}
            stroke="var(--flash-primary, #F25C05)"
            strokeWidth={4}
            strokeDasharray="6,6"
            opacity={0.5}
            style={{ pointerEvents: 'none' }}
          />
        )}
      </svg>
    </div>
  );
});
