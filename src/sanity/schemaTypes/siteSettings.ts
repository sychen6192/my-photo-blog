import { defineArrayMember, defineField, defineType } from 'sanity';
import gallery from '#gallery';
import { t } from '../strings';

const { name, description, owner, locale, theme, links, notice, request } = gallery.site;

/** One document with the id `siteSettings`. Empty fields fall back to gallery.config.ts. */
export const siteSettings = defineType({
  name: 'siteSettings',
  title: t.settings,
  type: 'document',
  // The form opens with what the site shows now.
  initialValue: {
    name,
    description,
    owner,
    locale,
    theme,
    links: links.map((link, i) => ({ _key: `link${i}`, _type: 'link', ...link })),
    ...(notice && { notice }),
    ...(request && { request }),
  },
  fields: [
    defineField({
      name: 'name',
      title: t.name,
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'description',
      title: t.summary,
      type: 'text',
      rows: 2,
      description: t.summaryHelp,
    }),
    defineField({
      name: 'about',
      title: t.about,
      type: 'array',
      description: t.aboutHelp,
      of: [{ type: 'block' }],
    }),
    defineField({ name: 'owner', title: t.owner, type: 'string', description: t.ownerHelp }),
    defineField({
      name: 'links',
      title: t.links,
      type: 'array',
      description: t.linksHelp,
      of: [
        defineArrayMember({
          type: 'object',
          name: 'link',
          fields: [
            defineField({
              name: 'label',
              title: t.linkLabel,
              type: 'string',
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: 'url',
              title: t.linkUrl,
              type: 'url',
              validation: (rule) => rule.required().uri({ scheme: ['https', 'http', 'mailto'] }),
            }),
          ],
          preview: { select: { title: 'label', subtitle: 'url' } },
        }),
      ],
    }),
    defineField({
      name: 'notice',
      title: t.notice,
      type: 'text',
      rows: 3,
      description: t.noticeHelp,
    }),
    defineField({ name: 'request', title: t.request, type: 'string', description: t.requestHelp }),
    defineField({
      name: 'locale',
      title: t.language,
      type: 'string',
      options: {
        list: [
          { value: 'ja', title: '日本語' },
          { value: 'zh-TW', title: '繁體中文' },
          { value: 'en', title: 'English' },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
    }),
    defineField({
      name: 'theme',
      title: t.theme,
      type: 'string',
      description: t.themeHelp,
      options: {
        list: [
          { value: 'dark', title: t.themeDark },
          { value: 'light', title: t.themeLight },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
    }),
  ],
  preview: { prepare: () => ({ title: t.settings, subtitle: t.settingsHelp }) },
});
