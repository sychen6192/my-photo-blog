import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  exposure,
  formatAperture,
  formatExif,
  formatFocalLength,
  formatShutter,
  formatTaken,
  readExif,
  scanJpeg,
} from './exif.ts';

describe('formatting', () => {
  it('prefers the 35mm equivalent focal length', () => {
    expect(formatFocalLength(35, 50)).toBe('50mm');
  });
  it('applies a crop factor only when one is given', () => {
    expect(formatFocalLength(35)).toBe('35mm');
    expect(formatFocalLength(35, undefined, 1.5)).toBe('53mm');
  });
  it('drops the decimal from whole apertures', () => {
    expect(formatAperture(2)).toBe('f/2');
    expect(formatAperture(2.8)).toBe('f/2.8');
  });
  it('writes short exposures as fractions and long ones as seconds', () => {
    expect(formatShutter(0.004)).toBe('1/250s');
    expect(formatShutter(0.4)).toBe('0.4s');
    expect(formatShutter(2)).toBe('2s');
  });
  it('turns the EXIF date into an ISO one and ignores an unset clock', () => {
    expect(formatTaken('2026:10:11 18:23:05')).toBe('2026-10-11T18:23:05');
    expect(formatTaken('0000:00:00 00:00:00')).toBeUndefined();
    expect(formatTaken(undefined)).toBeUndefined();
  });
});

describe('formatExif', () => {
  it('returns nothing for a file without EXIF', () => {
    expect(formatExif(null)).toEqual({});
  });
  it('builds every field from a Fujifilm file', () => {
    expect(
      formatExif({
        Make: 'FUJIFILM',
        Model: 'X-T50',
        LensModel: 'XF16-55mmF2.8 R LM WR II',
        FocalLength: 35,
        FNumber: 2.8,
        ExposureTime: 0.004,
        ISO: 400,
        DateTimeOriginal: '2026:10:11 18:23:05',
      }),
    ).toEqual({
      camera: 'FUJIFILM X-T50',
      lens: 'XF16-55mmF2.8 R LM WR II',
      exif: '53mm, f/2.8, 1/250s, ISO 400',
      takenAt: '2026-10-11T18:23:05',
    });
  });
  it('does not repeat a maker that is already in the model', () => {
    expect(formatExif({ Make: 'NIKON CORPORATION', Model: 'NIKON Z 6' }).camera).toBe('NIKON Z 6');
    expect(formatExif({ Make: 'Canon', Model: 'Canon EOS R6' }).camera).toBe('Canon EOS R6');
  });
  it('leaves the focal length alone on other makers', () => {
    expect(formatExif({ Make: 'SONY', Model: 'ILCE-7M4', FocalLength: 35 }).exif).toBe('35mm');
  });
});

describe('exposure', () => {
  const equivalent = (focal: string) => `${focal} equiv.`;

  it('says when a focal length is converted', () => {
    const photo = { camera: 'FUJIFILM X-T50', exif: '41mm, f/2.8, 1/500s, ISO 125' };
    expect(exposure(photo, equivalent)).toEqual(['41mm equiv.', 'f/2.8', '1/500s', 'ISO 125']);
  });
  it('leaves other cameras alone', () => {
    const photo = { camera: 'SONY ILCE-7M4', exif: '35mm, f/2.8' };
    expect(exposure(photo, equivalent)).toEqual(['35mm', 'f/2.8']);
  });
  it('is empty without camera data', () => {
    expect(exposure({}, equivalent)).toEqual([]);
  });
});

describe('reading a file', () => {
  const photo = (orientation: number) =>
    sharp({ create: { width: 60, height: 40, channels: 3, background: '#888' } })
      .withMetadata({
        orientation,
        exif: { IFD0: { Make: 'SONY', Model: 'ILCE-7M4' } },
      })
      .jpeg()
      .toBuffer();

  it('finds the size in the JPEG header', async () => {
    expect(scanJpeg(await photo(1)).size).toEqual({ width: 60, height: 40 });
  });
  it('gives up quietly when the header is cut off or the file is not a JPEG', async () => {
    expect(scanJpeg((await photo(1)).subarray(0, 40)).size).toBeUndefined();
    expect(scanJpeg(new Uint8Array([1, 2, 3, 4]))).toEqual({ xmp: false });
  });
  it('picks up the title and caption written in an editor', async () => {
    const xmp = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">桜の下の恋人</rdf:li></rdf:Alt></dc:title><dc:description><rdf:Alt><rdf:li xml:lang="x-default">A couple under cherry trees</rdf:li></rdf:Alt></dc:description></rdf:Description></rdf:RDF></x:xmpmeta>`;
    const file = await sharp(await photo(1))
      .withMetadata()
      .withXmp(xmp)
      .jpeg()
      .toBuffer();
    expect(await readExif(file)).toMatchObject({
      title: '桜の下の恋人',
      alt: 'A couple under cherry trees',
    });
  });
  it('swaps the sides of a photo taken upright', async () => {
    expect(await readExif(await photo(1))).toMatchObject({
      camera: 'SONY ILCE-7M4',
      width: 60,
      height: 40,
    });
    expect(await readExif(await photo(6))).toMatchObject({ width: 40, height: 60 });
  });
});
