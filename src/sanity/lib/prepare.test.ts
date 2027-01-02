import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { fit, oneAtATime, readPhoto } from './prepare';

describe('fit', () => {
  it('scales the longer side down and keeps the shape', () => {
    expect(fit(7728, 5152, 3000)).toEqual({ width: 3000, height: 2000 });
    expect(fit(5152, 7728, 3000)).toEqual({ width: 2000, height: 3000 });
  });

  it('never enlarges a photo', () => {
    expect(fit(2048, 1365, 3000)).toEqual({ width: 2048, height: 1365 });
  });
});

describe('readPhoto', () => {
  it('gives the size of the copy, for a photo taken upright too', async () => {
    const photo = await sharp({
      create: { width: 400, height: 200, channels: 3, background: '#888' },
    })
      .withExif({ IFD0: { Model: 'X-T50', Orientation: '6' } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const file = new File([new Uint8Array(photo)], '1.JPG');
    expect(await readPhoto(file, 100)).toMatchObject({ width: 50, height: 100 });
  });

  it('accepts a file without camera data', async () => {
    expect(await readPhoto(new File(['?'], '1.JPG'), 100)).toEqual({});
  });
});

describe('oneAtATime', () => {
  it('starts a call when the one before it has ended, even if that failed', async () => {
    const log: string[] = [];
    const run = oneAtATime(async (name: string) => {
      log.push(`start ${name}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
      log.push(`end ${name}`);
      if (name === 'a') throw new Error('broken');
      return name;
    });
    const calls = await Promise.allSettled([run('a'), run('b')]);
    expect(log).toEqual(['start a', 'end a', 'start b', 'end b']);
    expect(calls.map(({ status }) => status)).toEqual(['rejected', 'fulfilled']);
  });
});
