import { defineCollection } from 'astro:content';
import type { Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { file } from 'astro/loaders';
import { smartPunctuation } from './lib/typography';
import { loadPeople, loadPosts, loadSitePages, peopleDir, postsDir, sitePagesDir } from './lib/cms';

// Shape written by scripts/import-wordpress.ts, and produced from the admin's files by src/lib/cms.ts.
const entry = z.object({
  kind: z.enum(['page', 'post']),
  lang: z.enum(['en', 'tr']),
  wpId: z.number(),
  wpParentId: z.number().nullable(),
  slug: z.string(),
  path: z.string().startsWith('/').endsWith('/'),
  // Shown with typographic quotes and dashes, as WordPress does on the live site.
  title: z.string().transform((title) => smartPunctuation(title)),
  publishedAt: z.string(),
  categories: z.array(z.string()),
  excerpt: z.string().nullable(),
  summary: z.string(),
  translationGroup: z.string().nullable(),
  html: z.string(),
  media: z.array(z.string()),
  blocks: z.array(z.string()),
  flags: z.array(z.string()),
});

const localized = z.object({ en: z.string().optional(), tr: z.string().optional() }).partial();

const person = z.object({
  group: z.string(),
  slug: z.string(),
  name: z.string().min(1),
  title: localized.optional(),
  role: localized.optional(),
  photo: z.string().optional(),
  email: z.string().optional(),
  office: z.string().optional(),
  phone: z.string().optional(),
  homepage: z.string().optional(),
  program: localized.optional(),
  advisor: z.string().optional(),
  interests: localized.optional(),
  languages: z.array(z.enum(['en', 'tr'])).optional(),
  order: z.number().optional(),
});

/**
 * Reads the admin panel's JSON files through src/lib/cms.ts and reloads them
 * when they change during `npm run dev`.
 */
function cmsLoader(name: string, dir: string, read: () => Array<{ id: string }>): Loader {
  return {
    name,
    load: async ({ store, parseData, watcher, logger }) => {
      const sync = async () => {
        store.clear();
        for (const item of read()) {
          const { id, ...rest } = item as { id: string } & Record<string, unknown>;
          store.set({ id, data: await parseData({ id, data: rest }) });
        }
      };
      await sync();
      watcher?.add(dir);
      watcher?.on('all', (_event, changed) => {
        if (!changed.startsWith(dir)) return;
        sync().then(
          () => logger.info(`reloaded after a change to ${changed}`),
          (error: Error) => logger.error(error.message),
        );
      });
    },
  };
}

export const collections = {
  pages: defineCollection({ loader: file('src/content/generated/pages.json'), schema: entry }),
  posts: defineCollection({
    loader: cmsLoader('cms-posts', postsDir(), () => loadPosts().map((p) => ({ ...p }))),
    schema: entry,
  }),
  sitePages: defineCollection({
    loader: cmsLoader('cms-site-pages', sitePagesDir(), () => loadSitePages().map((p) => ({ ...p }))),
    schema: entry,
  }),
  people: defineCollection({ loader: cmsLoader('cms-people', peopleDir(), () => loadPeople()), schema: person }),
};
