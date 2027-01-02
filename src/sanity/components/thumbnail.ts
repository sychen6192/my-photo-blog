import gallery from '#gallery';

/** Address of a small copy. The site uses the same width, so it costs no extra transformation. */
export function thumbnail(filename: string): string | undefined {
  const { source } = gallery;
  return source.type === 'sanity' ? source.images.url(filename, { width: 400 }) : undefined;
}
