import { expect, it } from 'vitest';
import { sound } from './sound';

it('is a safe no-op outside the browser', () => {
  expect(() => { sound.unlock(); sound.place(); sound.cascade(3); sound.purr(); sound.finish(true); }).not.toThrow();
  sound.setMuted(true);
  expect(sound.isMuted).toBe(true);
  sound.setMuted(false);
});
