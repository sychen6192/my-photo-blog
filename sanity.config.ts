import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import gallery from '#gallery';
import { schemaTypes } from './src/sanity/schemaTypes';
import { t } from './src/sanity/strings';

const { source } = gallery;
if (source.type !== 'sanity') throw new Error('gallery.config.ts does not use Sanity');

/** There is one settings document, so the Studio offers no way to copy, delete or add one. */
const SETTINGS = 'siteSettings';
const SETTINGS_ACTIONS = ['publish', 'discardChanges', 'restore'];

export default defineConfig({
  name: 'default',
  title: gallery.site.name,
  projectId: source.projectId,
  dataset: source.dataset,
  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title(gallery.site.name)
          .items([
            S.documentTypeListItem('album').title(t.albums),
            S.divider(),
            S.listItem()
              .title(t.settings)
              .id(SETTINGS)
              .child(
                S.document()
                  .schemaType(SETTINGS)
                  .documentId(SETTINGS)
                  .initialValueTemplate(SETTINGS)
                  .title(t.settings),
              ),
          ]),
    }),
  ],
  schema: { types: schemaTypes },
  document: {
    newDocumentOptions: (items) => items.filter((item) => item.templateId !== SETTINGS),
    actions: (actions, { schemaType }) =>
      schemaType === SETTINGS
        ? actions.filter(({ action }) => action && SETTINGS_ACTIONS.includes(action))
        : actions,
  },
});
