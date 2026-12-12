import { expect, it } from 'vitest';
import { mobileResolution } from '../src/render/quality.js';

it('caps mobile pixel count in either orientation and reduces it on smaller devices', () => {
  const high = mobileResolution({ hardwareConcurrency: 8 });
  const low = mobileResolution({ deviceMemory: 4 });
  expect(low.ratio(375, 667)).toBe(1);
  expect(high.ratio(375, 667)).toBe(1.25);
  expect(low.ratio(900, 1200)).toBe(low.ratio(1200, 900));
  expect(low.ratio(900, 1200) ** 2 * 900 * 1200).toBeCloseTo(390000);
});

it('lowers resolution after sustained slow frames and restores it after stable recovery', () => {
  const quality = mobileResolution({ hardwareConcurrency: 4 });
  const ratio = () => quality.ratio(375, 667);
  const frames = (n, dt) => { for (let i = 0; i < n; i++) quality.update(dt); };
  frames(10, 0.1);
  expect(ratio()).toBe(1);
  frames(90, 0.1);
  expect(ratio()).toBe(0.75);
  frames(180, 1 / 60);
  expect(ratio()).toBe(0.75);
  frames(900, 1 / 60);
  expect(ratio()).toBe(1);
});
