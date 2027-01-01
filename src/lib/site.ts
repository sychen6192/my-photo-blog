/** The gallery's own texts and settings, as the pages use them. */
import { getEntry, type CollectionEntry } from 'astro:content';
import { strings, type Strings } from './i18n.ts';

export interface Site extends Readonly<CollectionEntry<'site'>['data']> {
  /** Interface text in the gallery's language. */
  t: Strings;
}

export async function getSite(): Promise<Site> {
  const entry = await getEntry('site', 'settings');
  if (!entry) throw new Error('The site settings did not load');
  return { ...entry.data, t: strings(entry.data.locale) };
}
