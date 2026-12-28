import type { BodyShape, Torso } from '../domain/types';
import type { RGBAImage } from '../image/pixels';
import { MIN_SCORE, type KeypointName, type Pose } from '../vision/pose';

/** Why a photo gave no body shape. */
export type EstimateProblem = 'not-visible' | 'turned' | 'arms';

export interface BodyEstimate {
  bodyShape: BodyShape | null;
  /** Needs the ankles in frame. */
  torso: Torso | null;
  /** Set when bodyShape is null. */
  problem: EstimateProblem | null;
}

const MIN_ALPHA = 128;
/** Shoulder joints closer together than this share of the torso mean the person is side-on. */
const MIN_FRONTAL = 0.4;

/**
 * Suggests body shape and torso length from one front-facing photo: MoveNet finds the
 * joints, and the cutout's mask gives the silhouette's width at the shoulders, waist and
 * hips. Widths seen from the front are not the circumferences that fit guides use, and
 * clothes add to them, so the thresholds are rules of thumb and the result is only ever a
 * suggestion the user can change.
 */
export function estimateBody(cutout: RGBAImage, pose: Pose): BodyEstimate {
  const none = (problem: EstimateProblem, torso: Torso | null = null) => ({ bodyShape: null, torso, problem });
  const seen = (...names: KeypointName[]) => names.every((n) => pose[n].score >= MIN_SCORE);
  if (!seen('leftShoulder', 'rightShoulder', 'leftHip', 'rightHip')) return none('not-visible');

  const mid = (a: KeypointName, b: KeypointName) => ({ x: (pose[a].x + pose[b].x) / 2, y: (pose[a].y + pose[b].y) / 2 });
  const shoulder = mid('leftShoulder', 'rightShoulder');
  const hip = mid('leftHip', 'rightHip');
  const length = hip.y - shoulder.y;
  if (length <= 0) return none('not-visible');
  if (Math.abs(pose.leftShoulder.x - pose.rightShoulder.x) < length * MIN_FRONTAL) return none('turned');

  const torso = seen('leftAnkle', 'rightAnkle') ? torsoLength(length, mid('leftAnkle', 'rightAnkle').y - hip.y) : null;

  /** The silhouette's unbroken run through the body's centre line at height y. */
  const run = (y: number) => {
    const row = Math.round(y);
    if (row < 0 || row >= cutout.height) return null;
    const solid = (x: number) => cutout.data[(row * cutout.width + x) * 4 + 3] >= MIN_ALPHA;
    const t = Math.min(1, Math.max(0, (row - shoulder.y) / length));
    const centre = Math.round(shoulder.x + (hip.x - shoulder.x) * t);
    if (centre < 0 || centre >= cutout.width || !solid(centre)) return null;
    let left = centre;
    let right = centre;
    while (left > 0 && solid(left - 1)) left--;
    while (right < cutout.width - 1 && solid(right + 1)) right++;
    return { left, right, width: right - left + 1 };
  };

  /** True when an arm lies within the run at this height, so its width isn't the body's. */
  const armInside = (y: number, r: { left: number; right: number }) =>
    (['left', 'right'] as const).some((side) =>
      (
        [
          [`${side}Shoulder`, `${side}Elbow`],
          [`${side}Elbow`, `${side}Wrist`],
        ] as const
      ).some(([from, to]) => {
        const a = pose[from];
        const b = pose[to];
        if (!seen(from, to) || a.y === b.y) return false;
        const t = (y - a.y) / (b.y - a.y);
        if (t < 0 || t > 1) return false;
        const x = a.x + (b.x - a.x) * t;
        return x >= r.left && x <= r.right;
      }),
    );

  /** Body widths over a band of the torso (0 = shoulders, 1 = hips), skipping rows with arms in them. */
  const band = (from: number, to: number) => {
    const widths: number[] = [];
    let rows = 0;
    for (let y = Math.round(shoulder.y + length * from); y <= shoulder.y + length * to; y++) {
      rows++;
      const r = run(y);
      if (r && !armInside(y, r)) widths.push(r.width);
    }
    return widths.length >= rows / 2 ? widths : null;
  };

  // Just below the joints, the deltoids are part of the shoulder width, so arms belong here.
  const shoulders = run(shoulder.y + length * 0.08)?.width;
  const waist = band(0.5, 0.8);
  const hips = band(0.95, 1.2);
  if (!shoulders) return none('not-visible', torso);
  if (!waist || !hips) return none('arms', torso);
  return { bodyShape: classify(shoulders, Math.min(...waist), Math.max(...hips)), torso, problem: null };
}

/** Front-view widths. Shoulders are normally somewhat wider than hips, so "balanced" is above 1. */
export function classify(shoulders: number, waist: number, hips: number): BodyShape {
  if (waist >= hips * 0.98) return 'oval';
  const ratio = shoulders / hips;
  if (ratio < 1) return 'triangle';
  if (ratio > 1.35) return 'inverted-triangle';
  return waist <= hips * 0.76 ? 'hourglass' : 'rectangle';
}

/** Shoulder-to-hip length against hip-to-ankle length; about 0.6 is typical. */
function torsoLength(torso: number, legs: number): Torso | null {
  if (legs <= 0) return null;
  const ratio = torso / legs;
  return ratio < 0.54 ? 'short' : ratio > 0.69 ? 'long' : 'balanced';
}

/** The most common answer across photos; the later photo wins a tie. */
export function mostCommon<T>(values: (T | null)[]): T | null {
  let best: T | null = null;
  let bestCount = 0;
  for (const v of values) {
    if (v === null) continue;
    const count = values.filter((x) => x === v).length;
    if (count >= bestCount) {
      best = v;
      bestCount = count;
    }
  }
  return best;
}
