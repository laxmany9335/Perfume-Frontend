/**
 * Deterministic Topographic Contour Generator
 * Produces repeatable SVG paths from a numeric `topoSeed` so SSR and client
 * renders stay identical and never re-randomize on re-render.
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TopoContour {
  id: string;
  d: string;
  elevation: number;
  isMajor: boolean;
  shiftX: number;
  shiftY: number;
}

export interface TopoMapData {
  contours: TopoContour[];
  peakX: number;
  peakY: number;
  secondaryPeakX: number;
  secondaryPeakY: number;
}

function smoothClosedPath(points: Array<{ x: number; y: number }>): string {
  const count = points.length;
  if (count < 3) return "";
  const segments: string[] = [];

  const first = points[0];
  const last = points[count - 1];
  if (!first || !last) return "";

  const startX = (last.x + first.x) / 2;
  const startY = (last.y + first.y) / 2;
  segments.push(`M ${startX.toFixed(2)} ${startY.toFixed(2)}`);

  for (let i = 0; i < count; i += 1) {
    const curr = points[i];
    const next = points[(i + 1) % count];
    if (!curr || !next) continue;
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    segments.push(
      `Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`,
    );
  }
  segments.push("Z");
  return segments.join(" ");
}

export function generateTopoContours(
  topoSeed: number,
  width = 320,
  height = 180,
  ringCount = 7,
): TopoMapData {
  const rand = mulberry32(topoSeed * 7919 + 17);

  const peakX = width * (0.34 + rand() * 0.34);
  const peakY = height * (0.32 + rand() * 0.36);
  const secondaryPeakX = width * (0.18 + rand() * 0.64);
  const secondaryPeakY = height * (0.2 + rand() * 0.6);

  const freqA = 2 + Math.floor(rand() * 3);
  const freqB = 3 + Math.floor(rand() * 3);
  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;
  const stretchX = 1.05 + rand() * 0.45;
  const stretchY = 0.72 + rand() * 0.32;
  const tilt = (rand() - 0.5) * 0.5;

  const contours: TopoContour[] = [];
  const samplePoints = 22;

  for (let r = 0; r < ringCount; r += 1) {
    const t = (r + 1) / ringCount;
    const baseRadius = Math.min(width, height) * (0.11 + t * 0.48);
    const points: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < samplePoints; i += 1) {
      const angle = (i / samplePoints) * Math.PI * 2;
      const wave =
        1 +
        0.16 * Math.sin(angle * freqA + phaseA + r * 0.14) +
        0.09 * Math.cos(angle * freqB + phaseB - r * 0.11);
      const rx = baseRadius * wave * stretchX;
      const ry = baseRadius * wave * stretchY;

      const rawX = Math.cos(angle) * rx;
      const rawY = Math.sin(angle) * ry;
      const rotX = rawX * Math.cos(tilt) - rawY * Math.sin(tilt);
      const rotY = rawX * Math.sin(tilt) + rawY * Math.cos(tilt);

      // Slight ridge pull toward the secondary peak on outer rings
      const pull = t * 0.14;
      const x = peakX + rotX + (secondaryPeakX - peakX) * pull * Math.cos(angle);
      const y = peakY + rotY + (secondaryPeakY - peakY) * pull * Math.sin(angle);
      points.push({ x, y });
    }

    const shiftDirection = r % 2 === 0 ? 1 : -1;
    contours.push({
      id: `contour-${topoSeed}-${r}`,
      d: smoothClosedPath(points),
      elevation: Math.round(1400 - r * 140),
      isMajor: r === 0 || r === 3 || r === ringCount - 1,
      shiftX: Number((shiftDirection * (2.5 + r * 0.8)).toFixed(2)),
      shiftY: Number(((r % 3 === 0 ? -1 : 1) * (1.8 + r * 0.5)).toFixed(2)),
    });
  }

  return {
    contours,
    peakX: Number(peakX.toFixed(1)),
    peakY: Number(peakY.toFixed(1)),
    secondaryPeakX: Number(secondaryPeakX.toFixed(1)),
    secondaryPeakY: Number(secondaryPeakY.toFixed(1)),
  };
}

export function generateDividerPath(seed: number, width = 1280, height = 24): string {
  const rand = mulberry32(seed * 3571 + 11);
  const steps = 16;
  const midY = height / 2;
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= steps; i += 1) {
    const x = (i / steps) * width;
    const edgeFade = Math.sin((i / steps) * Math.PI);
    const offset = (rand() - 0.5) * height * 0.72 * edgeFade;
    pts.push({ x, y: midY + offset });
  }

  const first = pts[0];
  if (!first) return "";
  let d = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    if (!prev || !curr) continue;
    const cx = (prev.x + curr.x) / 2;
    const cy = (prev.y + curr.y) / 2;
    d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  if (last) {
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  }
  return d;
}
