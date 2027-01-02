import { defineArrayMember, defineField, defineType } from 'sanity';
import { BatchPhotoInput } from '../components/BatchPhotoInput';
import { CoverInput } from '../components/CoverInput';
import { t } from '../strings';

/** Filled in by the importer, so the Studio only shows them. */
const measured = (name: 'camera' | 'lens' | 'exif' | 'takenAt') =>
  defineField({ name, title: t[name], type: 'string', readOnly: true });
const pixels = (name: 'width' | 'height') =>
  defineField({ name, title: t[name], type: 'number', readOnly: true });

export const album = defineType({
  name: 'album',
  title: t.album,
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: t.title,
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: t.slug,
      type: 'slug',
      description: t.slugHelp,
      options: { source: 'title', maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'date', title: t.date, type: 'date', description: t.dateHelp }),
    defineField({ name: 'location', title: t.location, type: 'string' }),
    defineField({
      name: 'description',
      title: t.description,
      type: 'array',
      description: t.descriptionHelp,
      of: [{ type: 'block' }],
    }),
    defineField({
      name: 'coverImage',
      title: t.cover,
      type: 'string',
      description: t.coverHelp,
      components: { input: CoverInput },
    }),
    defineField({
      name: 'photos',
      title: t.photos,
      type: 'array',
      components: { input: BatchPhotoInput },
      of: [
        defineArrayMember({
          type: 'object',
          name: 'photo',
          fields: [
            defineField({
              name: 'filename',
              title: t.filename,
              type: 'string',
              validation: (rule) => rule.required(),
            }),
            defineField({ name: 'title', title: t.caption, type: 'string' }),
            defineField({
              name: 'featured',
              title: t.featured,
              type: 'boolean',
              description: t.featuredHelp,
            }),
            measured('camera'),
            measured('lens'),
            measured('exif'),
            measured('takenAt'),
            pixels('width'),
            pixels('height'),
          ],
          preview: { select: { title: 'filename', subtitle: 'exif' } },
        }),
      ],
    }),
  ],
  preview: { select: { title: 'title', subtitle: 'slug.current' } },
});
