// Ported verbatim from wendler-tracker.html lines 578-597

export interface PlateCount { plate: number; count: number }
export interface LoadableResult { weight: number; perSide: PlateCount[] }

export function getLoadableWeight(target: number, plates: number[], barWeight: number): LoadableResult {
  if (target <= barWeight) return { weight: barWeight, perSide: [] };
  const targetPerSide = (target - barWeight) / 2;
  const sortedPlates = [...plates].sort((a, b) => b - a);
  const smallest = sortedPlates[sortedPlates.length - 1];
  const perSideRounded = Math.round(targetPerSide / smallest) * smallest;
  let remaining = perSideRounded;
  const perSide: PlateCount[] = [];
  for (const p of sortedPlates) {
    let count = 0;
    while (remaining + 0.001 >= p) { remaining -= p; count++; }
    if (count > 0) perSide.push({ plate: p, count });
  }
  return { weight: barWeight + perSideRounded * 2, perSide };
}

export function formatPlateBreakdown(perSide: PlateCount[]): string {
  if (!perSide || perSide.length === 0) return 'Bar only';
  return perSide.map(p => p.count > 1 ? `${p.count}×${p.plate}` : `${p.plate}`).join(' + ') + '/side';
}
