import { describe, expect, it } from 'vitest';
import { inOrder, planImport, planUpload, uploadFolder } from './addPhotos';

const file = (name: string, size = 3) => new File(['x'.repeat(size)], name);
const details = { camera: 'X', lens: 'Y', exif: 'Z', takenAt: 'T', width: 1, height: 1 };

describe('uploadFolder', () => {
  it('uses the folder the album is in, even if the address has changed since', () => {
    const photos = [{ filename: 'izu/1.JPG' }, { filename: 'izu/2026/2.JPG' }, {}];
    expect(uploadFolder(photos, 'izu-2026')).toBe('izu/2026/');
  });

  it('names the folder of a new album after its address', () => {
    expect(uploadFolder([], 'izu')).toBe('izu/');
    expect(uploadFolder([])).toBeUndefined();
  });
});

describe('planUpload', () => {
  it('uploads new photos in the order they were taken', () => {
    const [first, second] = [file('DSCF9.JPG'), file('DSCF10.jpg')];
    expect(planUpload([], [], 'izu/', [second, first])).toEqual({
      jobs: [
        { filename: 'izu/DSCF9.JPG', file: first },
        { filename: 'izu/DSCF10.jpg', file: second },
      ],
      problems: [],
    });
  });

  it('sends only what is missing when the same files are chosen again', () => {
    const stored = [
      { filename: 'izu/1.JPG', size: 3 },
      { filename: 'izu/2.JPG', size: 3 },
    ];
    const missing = file('3.JPG');
    const files = [file('1.JPG'), file('2.JPG'), missing];
    expect(planUpload([{ filename: 'izu/1.JPG' }], stored, 'izu/', files).jobs).toEqual([
      { filename: 'izu/2.JPG' }, // arrived, but the page closed before the album had it
      { filename: 'izu/3.JPG', file: missing },
    ]);
  });

  it('explains which files cannot be added', () => {
    const large = file('large.jpg');
    Object.defineProperty(large, 'size', { value: 200_000_000 });
    const stored = [{ filename: 'izu/1.JPG', size: 99 }];
    const files = [file('1.JPG'), file('a.raf'), file('empty.jpg', 0), large];
    expect(planUpload([], stored, 'izu/', files)).toEqual({
      jobs: [],
      problems: [
        { name: '1.JPG', reason: 'nameTaken' },
        { name: 'a.raf', reason: 'notJpeg' },
        { name: 'empty.jpg', reason: 'notJpeg' },
        { name: 'large.jpg', reason: 'tooLarge' },
      ],
    });
  });
});

describe('planImport', () => {
  it('reads photos that are new or lack camera data, and leaves complete ones alone', () => {
    const photos = [
      { filename: 'izu/1.JPG', ...details },
      { filename: 'izu/2.JPG', ...details, width: undefined },
    ];
    const stored = ['izu/10.JPG', 'izu/1.JPG', 'izu/2.JPG'].map((filename) => ({
      filename,
      size: 3,
    }));
    expect(planImport(photos, stored)).toEqual([
      { filename: 'izu/2.JPG' },
      { filename: 'izu/10.JPG' },
    ]);
  });
});

describe('inOrder', () => {
  it('runs a few at a time but hands over results in the original order', async () => {
    let running = 0;
    let most = 0;
    const results: number[] = [];
    await inOrder(
      [30, 5, 20, 1, 10],
      3,
      async (ms) => {
        most = Math.max(most, ++running);
        await new Promise((resolve) => setTimeout(resolve, ms));
        running--;
        return ms;
      },
      (ms) => results.push(ms),
    );
    expect(results).toEqual([30, 5, 20, 1, 10]);
    expect(most).toBe(3);
  });

  it('has nothing to do for an empty list', async () => {
    const results: number[] = [];
    await inOrder(
      [],
      3,
      async () => 1,
      (result) => results.push(result),
    );
    expect(results).toEqual([]);
  });
});
