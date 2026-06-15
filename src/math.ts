import type { Point, Calibration } from './types';

export function euclideanDistance(a: Point, b: Point) {
  return Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
}

export function shoelaceArea(points: Point[]) {
  const n = points.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    sum += points[i].x * points[j].y;
    sum -= points[j].x * points[i].y;
  }
  return Math.abs(sum) / 2;
}

export function realLength(pxLength: number, calibration: Calibration) {
  return pxLength * (calibration.realLength / calibration.pixelLength);
}

export function realArea(pxArea: number, calibration: Calibration) {
  const s = calibration.realLength / calibration.pixelLength;
  return pxArea * s * s;
}

export function polygonPerimeter(points: Point[]) {
  const n = points.length;
  if (n < 2) return 0;
  let perim = 0;
  for (let i = 0; i < n; i++) {
    perim += euclideanDistance(points[i], points[(i + 1) % n]);
  }
  return perim;
}

export function getControlPoint(a: Point, b: Point): Point {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return { x: mx, y: my };
  return {
    x: mx + (-dy / len) * len * 0.3,
    y: my + (dx / len) * len * 0.3,
  };
}

function quadraticBezier(t: number, p0: Point, p1: Point, p2: Point): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

export function flattenCurveSegments(
  points: Point[],
  controlPoints: Point[],
  isClosed: boolean,
  segments = 50
): Point[] {
  const result: Point[] = [];
  const n = points.length;
  if (n < 2) return points;
  const count = isClosed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % n;
    const cp = controlPoints[i] ?? getControlPoint(points[i], points[next]);
    for (let s = 0; s < segments; s++) {
      result.push(quadraticBezier(s / segments, points[i], cp, points[next]));
    }
  }
  if (isClosed) {
    result.push(points[0]);
  } else {
    result.push(points[n - 1]);
  }
  return result;
}

export function curvePerimeter(
  points: Point[],
  controlPoints: Point[],
  isClosed: boolean
) {
  const flat = flattenCurveSegments(points, controlPoints, isClosed);
  return polygonPerimeter(flat);
}

export function curveArea(
  points: Point[],
  controlPoints: Point[],
  isClosed: boolean
) {
  if (!isClosed) return 0;
  const flat = flattenCurveSegments(points, controlPoints, isClosed);
  return shoelaceArea(flat);
}