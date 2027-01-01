import { defineCliConfig } from 'sanity/cli';
import gallery from './gallery.config';

const { source } = gallery;
if (source.type !== 'sanity') throw new Error('gallery.config.ts does not use Sanity');

export default defineCliConfig({
  api: { projectId: source.projectId, dataset: source.dataset },
});
