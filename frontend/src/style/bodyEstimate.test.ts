import { KEYPOINTS, type Pose } from '../vision/pose';
import { classify, estimateBody, mostCommon } from './bodyEstimate';

/** A 200×400 cutout of a torso with the given widths, shoulders at y=100 and hips at y=200. */
function person(shoulders: number, waist: number, hips: number, armsDown = false) {
  const width = 200;
  const height = 400;
  const data = new Uint8Array(width * height * 4);
  const fill = (y: number, from: number, to: number) => {
    for (let x = from; x < to; x++) data[(y * width + x) * 4 + 3] = 255;
  };
  for (let y = 80; y < 380; y++) {
    const w = y < 140 ? shoulders : y < 185 ? waist : hips;
    fill(y, 100 - w / 2, 100 + w / 2);
  }
  const pose = {} as Pose;
  for (const k of KEYPOINTS) pose[k] = { x: 100, y: 0, score: 0 };
  const set = (name: keyof Pose, x: number, y: number) => (pose[name] = { x, y, score: 0.9 });
  for (const [side, s] of [['left', 1], ['right', -1]] as const) {
    set(`${side}Shoulder`, 100 + s * 35, 100);
    set(`${side}Hip`, 100 + s * 20, 200);
    set(`${side}Ankle`, 100 + s * 15, 367);
    // Arms held clear of the body, or hanging inside the silhouette.
    set(`${side}Elbow`, 100 + s * (armsDown ? 25 : 80), 160);
    set(`${side}Wrist`, 100 + s * (armsDown ? 25 : 95), 215);
  }
  return { cutout: { width, height, data }, pose };
}

test('classifies front-view widths', () => {
  expect(classify(100, 66, 90)).toBe('hourglass');
  expect(classify(100, 80, 90)).toBe('rectangle');
  expect(classify(80, 66, 90)).toBe('triangle');
  expect(classify(130, 70, 90)).toBe('inverted-triangle');
  expect(classify(100, 92, 90)).toBe('oval');
});

test('reads shape and torso from a cutout and its joints', () => {
  const { cutout, pose } = person(100, 60, 90);
  expect(estimateBody(cutout, pose)).toEqual({ bodyShape: 'hourglass', torso: 'balanced', problem: null });
});

test('gives no shape when the arms hide the waist', () => {
  const { cutout, pose } = person(100, 60, 90, true);
  expect(estimateBody(cutout, pose)).toMatchObject({ bodyShape: null, problem: 'arms' });
});

test('gives nothing for a head shot or a side view', () => {
  const headShot = person(100, 60, 90);
  headShot.pose.leftHip.score = 0;
  expect(estimateBody(headShot.cutout, headShot.pose).problem).toBe('not-visible');
  const side = person(100, 60, 90);
  side.pose.leftShoulder.x = 105;
  side.pose.rightShoulder.x = 95;
  expect(estimateBody(side.cutout, side.pose).problem).toBe('turned');
});

test('takes the most common answer, the later one on a tie', () => {
  expect(mostCommon(['a', null, 'b', 'a'])).toBe('a');
  expect(mostCommon(['a', 'b'])).toBe('b');
  expect(mostCommon([null])).toBeNull();
});
