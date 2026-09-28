import { Hold as BackendHold, HoldType } from '@/types/betadocs';

export const HOLD_COLORS: Record<HoldType, string> = {
  left: '#F25C05',
  right: '#FB923C',
  foot: '#EAB308',
};

export function renderHoldsOnCanvas(
  ctx: CanvasRenderingContext2D,
  holds: BackendHold[],
  canvasWidth: number,
  canvasHeight: number,
  selectedHoldId: string | null = null
) {
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  
  let handCounter = 0;
  let footCounter = 0;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  const holdsWithLabels = holds.map(h => {
    let label = '';
    if (h.type === 'foot') {
      label = alphabet[footCounter % 26];
      footCounter++;
    } else {
      label = (handCounter + 1).toString();
      handCounter++;
    }
    return { ...h, _generatedLabel: label };
  });

  const sortedHolds = holdsWithLabels.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  sortedHolds.forEach(h => {
    const isSelected = h.id === selectedHoldId;
    const pxX = h.x * canvasWidth;
    const pxY = h.y * canvasHeight;
    const pxRadius = h.size * canvasWidth;
    
    const scaleRatio = pxRadius / 20;

    ctx.beginPath();
    ctx.arc(pxX, pxY, pxRadius, 0, Math.PI * 2);
    
    ctx.lineWidth = Math.max(2, (isSelected ? 14 : 10) * scaleRatio);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(pxX, pxY, pxRadius, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1.5, (isSelected ? 10 : 6) * scaleRatio);
    
    if (isSelected) {
      ctx.shadowColor = HOLD_COLORS[h.type];
      ctx.shadowBlur = 15 * scaleRatio;
    } else {
      ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
      ctx.shadowBlur = 6 * scaleRatio;
    }

    ctx.strokeStyle = HOLD_COLORS[h.type] || '#FFFFFF';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    const label = h._generatedLabel;

    ctx.font = `bold ${Math.max(10, pxRadius * 0.9)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Black glyph on a solid white outline — the same crisp-ring look as the hold
    // circle itself — reads clearly against every hold color (including the pale
    // yellow foot-hold ring, where a colored fill used to nearly disappear).
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, pxRadius * 0.22);
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText(label, pxX, pxY);
    ctx.fillStyle = '#000000';
    ctx.fillText(label, pxX, pxY);
  });
}
