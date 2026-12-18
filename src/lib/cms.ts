/**
 * Content edited in the admin panel (/admin/, Sveltia CMS): news and
 * announcements, and the people directories. Each item is one JSON file:
 *
 *   src/content/posts/<lang>/<slug>.json    a news item or announcement
 *   src/content/people/<group>/<slug>.json  a person on one people page
 *   src/content/site-pages/<slug>.json      a page that was never in WordPress
 *                                           (e.g. /exchange/), at /<slug>/
 *
 * This module only reads files (no Astro APIs), so the site's content
 * collections and the verification scripts read the same data in the same way.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { categories, type CategoryKey } from '../config/categories';
import { excerptText, mediaRefs, summarise } from './entry-text';
import { smartPunctuation } from './typography';

type Lang = 'en' | 'tr';
const LANGS: Lang[] = ['en', 'tr'];

export const postsDir = (root = process.cwd()) => join(root, 'src', 'content', 'posts');
export const peopleDir = (root = process.cwd()) => join(root, 'src', 'content', 'people');
export const sitePagesDir = (root = process.cwd()) => join(root, 'src', 'content', 'site-pages');

/** A news item or announcement as stored by the admin panel. */
export interface PostFile {
  title: string;
  /** Local Ankara time, YYYY-MM-DDTHH:mm:ss (an ISO string with a zone is cut to that). */
  date: string;
  categories: CategoryKey[];
  /** Turkish items: file name (slug) of the English version. */
  translationOf?: string;
  /** Optional photo shown above the text and used as the thumbnail. */
  image?: string;
  /** Optional short text for listings; otherwise the start of the body is used. */
  excerpt?: string;
  /** HTML body. */
  body: string;
  /** WordPress ID of items migrated from the old site. */
  wpId?: number;
}

/** Same shape as the WordPress import (src/content/generated/*.json). */
export interface PostEntry {
  id: string;
  kind: 'post';
  lang: Lang;
  wpId: number;
  wpParentId: null;
  slug: string;
  path: string;
  title: string;
  publishedAt: string;
  categories: string[];
  excerpt: string | null;
  summary: string;
  translationGroup: string | null;
  html: string;
  media: string[];
  blocks: string[];
  flags: string[];
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ORDER: CategoryKey[] = ['news', 'announcements', 'uncategorized'];

/** The archive a post's URL lives under: news wins, as on the WordPress site. */
export function primaryCategory(cats: string[]): CategoryKey {
  const key = ORDER.find((k) => cats.includes(k));
  if (!key) throw new Error(`no known category in [${cats.join(', ')}]`);
  return key;
}

export function postPath(lang: Lang, slug: string, cats: string[]): string {
  return `${categories[primaryCategory(cats)][lang].path}${slug}/`;
}

function jsonFiles(dir: string): string[] {
  return existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')).sort() : [];
}

function readJson<T>(file: string): T {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`);
  }
}

function normaliseDate(value: string, where: string): string {
  const m = String(value).match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(:\d{2})?)?/);
  if (!m) throw new Error(`${where}: date "${value}" is not YYYY-MM-DDTHH:mm:ss`);
  return `${m[1]}T${m[2] ?? '00:00'}${m[3] ?? ':00'}`;
}

function escapeAttr(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

export function loadPosts(root = process.cwd()): PostEntry[] {
  const out: PostEntry[] = [];
  const englishSlugs = new Set(jsonFiles(join(postsDir(root), 'en')).map((n) => n.slice(0, -5)));
  for (const lang of LANGS) {
    const dir = join(postsDir(root), lang);
    for (const name of jsonFiles(dir)) {
      const slug = name.slice(0, -5);
      const where = `src/content/posts/${lang}/${name}`;
      if (!SLUG.test(slug)) throw new Error(`${where}: file name must be lower-case letters, digits and hyphens`);
      const file = readJson<PostFile>(join(dir, name));
      if (!file.title?.trim()) throw new Error(`${where}: title is empty`);
      if (!file.body?.trim()) throw new Error(`${where}: body is empty`);
      if (!Array.isArray(file.categories) || !file.categories.length) throw new Error(`${where}: no category`);
      if (lang === 'tr' && file.translationOf && !englishSlugs.has(file.translationOf)) {
        throw new Error(`${where}: translationOf "${file.translationOf}" is not an English item`);
      }
      const image = file.image?.trim();
      const html = `${image ? `<figure class="wp-block-image size-full"><img src="${escapeAttr(image)}" alt=""/></figure>\n\n` : ''}${file.body.trim()}`;
      const path = postPath(lang, slug, file.categories);
      // English items are their own translation key; Turkish ones point at theirs.
      const key = lang === 'en' ? slug : file.translationOf;
      out.push({
        id: path,
        kind: 'post',
        lang,
        wpId: file.wpId ?? 0,
        wpParentId: null,
        slug,
        path,
        title: file.title.trim(),
        publishedAt: normaliseDate(file.date, where),
        categories: [...new Set(file.categories)],
        excerpt: file.excerpt?.trim() || null,
        summary: smartPunctuation(summarise(excerptText(html))),
        translationGroup: key ? `post:${key}` : null,
        html,
        media: mediaRefs(html),
        blocks: [],
        flags: /<iframe/i.test(html) ? ['iframe'] : [],
      });
    }
  }
  return out.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.path.localeCompare(b.path));
}

// ---------------------------------------------------------------- site pages

/** A page edited in the admin panel that has no WordPress original. English only. */
export interface SitePageFile {
  title: string;
  /** Optional text for search results and link previews. */
  description?: string;
  /** HTML body. */
  body: string;
}

/** Same shape as an imported WordPress page; the URL is /<file name>/. */
export interface SitePageEntry extends Omit<PostEntry, 'kind'> {
  kind: 'page';
}

export function loadSitePages(root = process.cwd()): SitePageEntry[] {
  return jsonFiles(sitePagesDir(root)).map((name) => {
    const slug = name.slice(0, -5);
    const where = `src/content/site-pages/${name}`;
    if (!SLUG.test(slug)) throw new Error(`${where}: file name must be lower-case letters, digits and hyphens`);
    const file = readJson<SitePageFile>(join(sitePagesDir(root), name));
    if (!file.title?.trim()) throw new Error(`${where}: title is empty`);
    if (!file.body?.trim()) throw new Error(`${where}: body is empty`);
    const html = file.body.trim();
    const path = `/${slug}/`;
    return {
      id: path,
      kind: 'page',
      lang: 'en',
      wpId: 0,
      wpParentId: null,
      slug,
      path,
      title: file.title.trim(),
      publishedAt: '2026-12-18T00:00:00',
      categories: [],
      excerpt: file.description?.trim() || null,
      summary: smartPunctuation(summarise(excerptText(html))),
      translationGroup: null,
      html,
      media: mediaRefs(html),
      blocks: [],
      flags: /<iframe/i.test(html) ? ['iframe'] : [],
    };
  });
}

// ---------------------------------------------------------------- people

export type Localized = Partial<Record<Lang, string>>;

/** A person on one people page, in both languages. */
export interface PersonFile {
  name: string;
  title?: Localized;
  role?: Localized;
  photo?: string;
  email?: string;
  office?: string;
  phone?: string;
  homepage?: string;
  /** Students: "Ph.D. Student", "1st Year Student"... */
  program?: Localized;
  advisor?: string;
  /** Research interests or working areas. */
  interests?: Localized;
  /** Languages whose page lists this person (default: both). */
  languages?: Lang[];
  /** Position on the page; lower comes first. */
  order?: number;
}

export interface PersonEntry extends PersonFile {
  id: string;
  group: string;
  slug: string;
}

export function loadPeople(root = process.cwd()): PersonEntry[] {
  const out: PersonEntry[] = [];
  const base = peopleDir(root);
  if (!existsSync(base)) return out;
  for (const group of readdirSync(base).sort()) {
    const dir = join(base, group);
    for (const name of jsonFiles(dir)) {
      const slug = name.slice(0, -5);
      const where = `src/content/people/${group}/${name}`;
      const file = readJson<PersonFile>(join(dir, name));
      if (!file.name?.trim()) throw new Error(`${where}: name is empty`);
      for (const l of file.languages ?? []) if (!LANGS.includes(l)) throw new Error(`${where}: unknown language "${l}"`);
      out.push({ ...file, name: file.name.trim(), id: `${group}/${slug}`, group, slug });
    }
  }
  return out;
}

/** People shown on a group's page in one language, in page order. */
export function peopleOn<T extends PersonEntry>(people: T[], group: string, lang: Lang): T[] {
  return people
    .filter((p) => p.group === group && (p.languages?.length ? p.languages.includes(lang) : true))
    .sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.name.localeCompare(b.name, 'tr'));
}

/** The value for one language, falling back to the other one. */
export function pick(value: Localized | undefined, lang: Lang): string | undefined {
  const v = value?.[lang]?.trim() || value?.[lang === 'en' ? 'tr' : 'en']?.trim();
  return v || undefined;
}
