/**
 * Camera data from a photo file. Shared by the build (local albums), the Studio and
 * the Worker, so it must run in Node, in browsers and in Workers.
 */
import exifr from 'exifr';

export interface ExifFields {
  camera?: string;
  lens?: string;
  /** Ready to display, for example `24mm, f/5.6, 1/250s, ISO 320`. */
  exif?: string;
  /** Camera clock time without a zone, for example `2026-10-11T18:23:05`. */
  takenAt?: string;
  /** Size in pixels as displayed, after applying the orientation flag. */
  width?: number;
  height?: number;
  /** Title and caption written in Lightroom, Capture One or similar. */
  title?: string;
  alt?: string;
}

/** These cameras have a sensor smaller than 35mm film, so their focal lengths are converted. */
const FUJIFILM_X = /^fujifilm x/i;

const TAGS = [
  'Make',
  'Model',
  'LensModel',
  'FocalLength',
  'FocalLengthIn35mmFormat',
  'FNumber',
  'ExposureTime',
  'ISO',
  'DateTimeOriginal',
  'Orientation',
  'ExifImageWidth',
  'ExifImageHeight',
];

export function formatFocalLength(mm: number, equivalent?: number, crop = 1): string {
  return `${Math.round(equivalent || mm * crop)}mm`;
}

export function formatAperture(f: number): string {
  return `f/${Number(f.toFixed(1))}`;
}

export function formatShutter(seconds: number): string {
  if (seconds >= 0.3) return `${Number(seconds.toFixed(1))}s`;
  return `1/${Math.round(1 / seconds)}s`;
}

/** `2026:10:11 18:23:05` to `2026-10-11T18:23:05`. Cameras with an unset clock write zeros. */
export function formatTaken(raw: unknown): string | undefined {
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/.exec(String(raw ?? ''));
  if (!match || match[1] === '0000') return undefined;
  return `${match[1]}-${match[2]}-${match[3]}T${match[4]}`;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.replaceAll('\0', '').trim() : '';
}

/** Turns raw EXIF tags into the strings the gallery displays. */
export function formatExif(tags: Record<string, unknown> | null | undefined): ExifFields {
  if (!tags) return {};
  const out: ExifFields = {};

  const make = text(tags.Make);
  const model = text(tags.Model);
  const brand = make.split(' ')[0].toLowerCase();
  const camera =
    brand && !model.toLowerCase().startsWith(brand) ? `${make} ${model}`.trim() : model;
  if (camera) out.camera = camera;

  const lens = text(tags.LensModel);
  if (lens) out.lens = lens;

  // Fujifilm X bodies are APS-C and sometimes leave out the 35mm equivalent.
  const crop = FUJIFILM_X.test(camera) ? 1.5 : 1;
  const number = (key: string) =>
    typeof tags[key] === 'number' ? (tags[key] as number) : undefined;
  const focal = number('FocalLength');
  const aperture = number('FNumber');
  const shutter = number('ExposureTime');
  const iso = number('ISO');
  const parts = [
    focal && formatFocalLength(focal, number('FocalLengthIn35mmFormat'), crop),
    aperture && formatAperture(aperture),
    shutter && formatShutter(shutter),
    iso && `ISO ${iso}`,
  ].filter(Boolean);
  if (parts.length) out.exif = parts.join(', ');

  const taken = formatTaken(tags.DateTimeOriginal);
  if (taken) out.takenAt = taken;

  return out;
}

/**
 * The settings one by one. A converted focal length has to say so: beside the name of a 27mm
 * lens, a plain `41mm` looks like a mistake.
 */
export function exposure(
  { camera = '', exif = '' }: ExifFields,
  equivalent: (focal: string) => string,
): string[] {
  const converted = FUJIFILM_X.test(camera);
  return exif
    .split(', ')
    .filter(Boolean)
    .map((part) => (converted && part.endsWith('mm') ? equivalent(part) : part));
}

interface JpegHeader {
  /** Pixel size before the orientation flag is applied. */
  size?: { width: number; height: number };
  /** Whether an editor left a title or caption block in the file. */
  xmp: boolean;
}

const XMP = 'http://ns.adobe.com/xap/1.0/';

/** Walks the segments at the start of a JPEG. Fine with a file that is cut off. */
export function scanJpeg(bytes: Uint8Array): JpegHeader {
  const header: JpegHeader = { xmp: false };
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return header;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 2;
  while (at + 9 < bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at += 1; // padding
      continue;
    }
    // SOF0 to SOF15, without the three codes in that range that mean something else.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      header.size = { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
      return header;
    }
    if (marker === 0xe1) {
      const name = bytes.subarray(at + 4, at + 4 + XMP.length);
      if (String.fromCharCode(...name) === XMP) header.xmp = true;
    }
    at += 2 + view.getUint16(at + 2);
  }
  return header;
}

/** XMP text comes as a string, as one language version or as a list of them. */
function xmpText(value: unknown): string {
  if (Array.isArray(value)) {
    return xmpText(value.find((version) => version?.lang === 'x-default') ?? value[0]);
  }
  return text(typeof value === 'object' && value ? (value as { value?: unknown }).value : value);
}

/**
 * Reads the fields from a file or from its first bytes.
 * 128 KB is enough for the EXIF block of every camera tested so far.
 */
export async function readExif(file: ArrayBuffer | Uint8Array): Promise<ExifFields> {
  const bytes = file instanceof Uint8Array ? file : new Uint8Array(file);
  const tags = await exifr.parse(bytes, {
    pick: TAGS,
    gps: false,
    interop: false,
    translateValues: false,
    reviveValues: false,
  });
  const out = formatExif(tags);

  const jpeg = scanJpeg(bytes);
  const size =
    jpeg.size ??
    (tags?.ExifImageWidth && tags?.ExifImageHeight
      ? { width: tags.ExifImageWidth, height: tags.ExifImageHeight }
      : undefined);
  if (size) {
    const sideways = tags?.Orientation >= 5;
    out.width = sideways ? size.height : size.width;
    out.height = sideways ? size.width : size.height;
  }

  const xmp = jpeg.xmp
    ? await exifr.parse(bytes, { tiff: false, xmp: true }).catch(() => undefined)
    : undefined;
  const title = xmpText(xmp?.title);
  const alt = xmpText(xmp?.description);
  if (title) out.title = title;
  if (alt) out.alt = alt;
  return out;
}
