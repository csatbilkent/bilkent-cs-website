/**
 * Converts the pages of the filtered content dataset (migration/source/public_content.json,
 * made by `npm run dataset:prepare`) into the normalised JSON that the Astro
 * content collections read, and writes a content inventory report.
 *
 *   npm run import:content            # regenerate src/content/generated/ and docs/CONTENT-INVENTORY.md
 *   npm run import:content -- --check # fail if those files are not what the dataset produces
 *
 * The script never rewrites prose. It only:
 *   - strips Gutenberg block comments (<!-- wp:... -->) and keeps the HTML,
 *   - refuses datasets that still contain other HTML comments (hidden content
 *     on the live site, which dataset:prepare removes),
 *   - turns absolute links to the old site into root-relative paths,
 *   - records language, category, translation group and media references,
 *   - derives a plain-text summary (first words of the body) for listings,
 *   - flags blocks that cannot be migrated as-is.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { decodeEntities, excerptText, mediaRefs, summarise, SUMMARY_WORDS } from '../src/lib/entry-text';
import { sortFaculty } from '../src/lib/faculty-order';
import { smartPunctuation } from '../src/lib/typography';
import { pageOverrides } from '../src/config/content-rules';

const ROOT = resolve(import.meta.dirname, '..');
const CHECK = process.argv.includes('--check');
const SOURCE = resolve(ROOT, process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'migration/source/public_content.json');
const OUT_DIR = resolve(ROOT, 'src/content/generated');
const REPORT = resolve(ROOT, 'docs/CONTENT-INVENTORY.md');
const OLD_ORIGINS = ['https://w3.cs.bilkent.edu.tr', 'http://w3.cs.bilkent.edu.tr'];

// Blocks whose markup survives as plain HTML.
const PORTABLE_BLOCKS = new Set([
  'paragraph', 'heading', 'list', 'list-item', 'image', 'group', 'separator',
  'table', 'spacer', 'columns', 'column', 'gallery',
]);

type Lang = 'en' | 'tr';
type Kind = 'page' | 'post';

interface WpTerm { domain: string; slug: string; name: string }
interface WpItem {
  title: string;
  slug: string;
  original_url: string;
  content_html_or_wp_blocks: string;
  excerpt: string;
  published_at: string;
  parent_post_id: string;
  original_post_id: string;
  categories: WpTerm[];
}
interface WpExport {
  site_url: string;
  generated_from: string;
  published_pages: WpItem[];
  published_posts: WpItem[];
  published_navigation_records: WpItem[];
}

export interface Entry {
  id: string;
  kind: Kind;
  lang: Lang;
  wpId: number;
  wpParentId: number | null;
  slug: string;
  path: string;
  title: string;
  publishedAt: string;
  /** Category slugs normalised to English (news, announcements, uncategorized). */
  categories: string[];
  /** Excerpt written in WordPress, if any. */
  excerpt: string | null;
  /** First words of the body text, for listings when no excerpt exists. */
  summary: string;
  translationGroup: string | null;
  html: string;
  media: string[];
  blocks: string[];
  flags: string[];
}

// Polylang gives each language its own category slug; map them to one key.
const CATEGORY_KEYS: Record<string, string> = {
  news: 'news',
  haberler: 'news',
  announcements: 'announcements',
  duyurular: 'announcements',
  uncategorized: 'uncategorized',
  siniflandirilmamis: 'uncategorized',
};

function toRootRelative(url: string): string {
  for (const origin of OLD_ORIGINS) {
    if (url.startsWith(origin)) return url.slice(origin.length) || '/';
  }
  return url;
}

function cleanHtml(raw: string, path: string): string {
  let html = raw.replace(/<!--\s*\/?wp:[\s\S]*?-->/g, '');
  if (/<!--/.test(html)) {
    throw new Error(`${path} contains hidden HTML comments. Prepare the dataset with npm run dataset:prepare, which removes them.`);
  }
  html = html.replace(/\b(href|src)="(https?:\/\/w3\.cs\.bilkent\.edu\.tr[^"]*)"/g,
    (_m, attr: string, url: string) => `${attr}="${toRootRelative(url)}"`);
  // srcset lists point at the same uploads; rewrite each candidate.
  html = html.replace(/\bsrcset="([^"]*)"/g, (_m, list: string) =>
    `srcset="${list.split(',').map((c) => toRootRelative(c.trim())).join(', ')}"`);
  return html.replace(/\n{3,}/g, '\n\n').trim();
}

function flagsFor(blocks: string[], html: string): string[] {
  const flags: string[] = [];
  const set = new Set(blocks);
  if (set.has('html')) flags.push('custom-html-block');
  if (set.has('embed')) flags.push('embed');
  if (set.has('latest-posts')) flags.push('dynamic-latest-posts');
  for (const b of set) {
    if (!PORTABLE_BLOCKS.has(b) && !['html', 'embed', 'latest-posts'].includes(b)) flags.push(`unhandled-block:${b}`);
  }
  if (/<iframe/i.test(html)) flags.push('iframe');
  if (/<script/i.test(html)) flags.push('inline-script');
  if (/<form/i.test(html)) flags.push('form');
  // WordPress shortcodes are lower-case: [name], [name key="v"], [/name].
  // "[at]"/"[dot]" are e-mail obfuscation and bracketed citations are not shortcodes.
  const text = html.replace(/<[^>]+>/g, '').replace(/\[(at|dot)\]/g, '');
  if (/\[\/?[a-z_][a-z0-9_-]*(\s+[a-z_-]+=("[^"]*"|'[^']*'|[^\s\]]+))*\s*\/?\]/.test(text)) flags.push('possible-shortcode');
  return flags;
}

function normalise(item: WpItem, kind: Kind): Entry {
  const terms = item.categories ?? [];
  const lang = (terms.find((t) => t.domain === 'language')?.slug ?? 'en') as Lang;
  const path = toRootRelative(item.original_url);
  const blocks = [...item.content_html_or_wp_blocks.matchAll(/<!--\s*wp:([a-z0-9/-]+)/g)].map((m) => m[1]!);
  // A page override (src/config/content-rules.ts) replaces the body from the export.
  const override = kind === 'page' ? pageOverrides[path] : undefined;
  const html = sortFaculty(cleanHtml(override ? readFileSync(resolve(ROOT, override.file), 'utf8') : item.content_html_or_wp_blocks, path), path);
  const excerpt = item.excerpt.trim() ? decodeEntities(item.excerpt.trim()) : null;
  const parent = Number(item.parent_post_id);
  return {
    id: path,
    kind,
    lang,
    wpId: Number(item.original_post_id),
    wpParentId: parent > 0 ? parent : null,
    slug: decodeURIComponent(item.slug),
    path,
    title: decodeEntities(item.title),
    publishedAt: item.published_at.replace(' ', 'T'),
    categories: [...new Set(terms.filter((t) => t.domain === 'category').map((t) => CATEGORY_KEYS[t.slug] ?? t.slug))],
    excerpt,
    summary: smartPunctuation(summarise(excerptText(html))),
    translationGroup: terms.find((t) => t.domain === 'post_translations')?.slug ?? null,
    html,
    media: mediaRefs(html),
    blocks: [...new Set(blocks)].sort(),
    flags: flagsFor(blocks, html),
  };
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, '\\|');
}

function report(src: WpExport, pages: Entry[], posts: Entry[]): string {
  const all = [...pages, ...posts];
  const byGroup = new Map<string, Entry[]>();
  for (const e of all) if (e.translationGroup) byGroup.set(e.translationGroup, [...(byGroup.get(e.translationGroup) ?? []), e]);
  const counterpart = (e: Entry) => byGroup.get(e.translationGroup ?? '')?.find((o) => o.lang !== e.lang);
  const blockCounts = new Map<string, number>();
  for (const e of all) for (const b of e.blocks) blockCounts.set(b, (blockCounts.get(b) ?? 0) + 1);
  const media = new Set(all.flatMap((e) => e.media));

  const lines: string[] = [];
  lines.push('# Content inventory', '');
  lines.push(`Generated by \`npm run import:content\` from ${src.generated_from}. Do not edit by hand.`, '');
  lines.push('News and announcements are not imported: they are edited in the admin panel (`src/content/posts/`). The people lists on the people pages come from `src/content/people/`.', '');
  lines.push('## Totals', '');
  lines.push('| Type | English | Turkish | Total |', '|---|---:|---:|---:|');
  for (const [label, list] of [['Pages', pages], ['Posts', posts]] as const) {
    lines.push(`| ${label} | ${list.filter((e) => e.lang === 'en').length} | ${list.filter((e) => e.lang === 'tr').length} | ${list.length} |`);
  }
  lines.push(`| Navigation records | | | ${src.published_navigation_records.length} |`);
  lines.push(`| Media files referenced in content | | | ${media.size} |`, '');

  lines.push('## Page routes', '');
  lines.push('Every route below must exist in the new site with the same path.', '');
  lines.push('| Path | Lang | Title | Counterpart | Flags |', '|---|---|---|---|---|');
  for (const p of [...pages].sort((a, b) => a.path.localeCompare(b.path))) {
    const other = counterpart(p);
    lines.push(`| \`${p.path}\` | ${p.lang} | ${escapeCell(p.title)} | ${other ? `\`${other.path}\`` : '**none**'} | ${p.flags.join(', ')} |`);
  }
  lines.push('');

  lines.push('## Post routes by category', '');
  const cats = new Map<string, Entry[]>();
  for (const p of posts) {
    const key = `${p.lang} / ${p.categories.join(', ') || '(none)'}`;
    cats.set(key, [...(cats.get(key) ?? []), p]);
  }
  lines.push('| Language / categories | Posts | Path pattern |', '|---|---:|---|');
  for (const [key, list] of [...cats].sort()) {
    const patterns = [...new Set(list.map((p) => p.path.replace(/[^/]+\/$/, '…/')))];
    lines.push(`| ${key} | ${list.length} | ${patterns.map((x) => `\`${x}\``).join(' ')} |`);
  }
  lines.push('');

  const untranslated = all.filter((e) => !counterpart(e));
  lines.push('## Content without a translation', '');
  lines.push(`${untranslated.length} items have no counterpart in the other language.`, '');
  for (const e of untranslated.sort((a, b) => a.path.localeCompare(b.path))) lines.push(`- \`${e.path}\` (${e.lang}, ${e.kind}) ${escapeCell(e.title)}`);
  lines.push('');

  lines.push('## Block usage', '');
  lines.push('| Block | Items using it | Migrates as plain HTML |', '|---|---:|---|');
  for (const [b, n] of [...blockCounts].sort((a, b) => b[1] - a[1])) lines.push(`| \`${b}\` | ${n} | ${PORTABLE_BLOCKS.has(b) ? 'yes' : '**review**'} |`);
  lines.push('');

  const flagged = all.filter((e) => e.flags.length);
  lines.push('## Items needing manual review', '');
  lines.push('| Path | Flags |', '|---|---|');
  for (const e of flagged.sort((a, b) => a.path.localeCompare(b.path))) lines.push(`| \`${e.path}\` | ${e.flags.join(', ')} |`);
  lines.push('');

  lines.push('## Hidden content', '');
  lines.push('Content hidden in HTML comments on the live site is removed when the dataset is prepared (`npm run dataset:prepare`) and is not stored in this repository. `migration/source/README.md` records how many comments were removed, and where.', '');

  lines.push('## Excerpts', '');
  lines.push(`${all.filter((e) => e.excerpt).length} of ${all.length} items have a WordPress excerpt. Listings fall back to the first ${SUMMARY_WORDS} words of the body.`, '');
  return lines.join('\n');
}

const src = JSON.parse(readFileSync(SOURCE, 'utf8')) as WpExport;
const pages = src.published_pages.map((p) => normalise(p, 'page'));
for (const path of Object.keys(pageOverrides)) {
  if (!pages.some((p) => p.path === path)) throw new Error(`pageOverrides: no page ${path} in the export`);
}
// News and announcements are edited in the admin panel (src/content/posts/, see
// src/lib/cms.ts) since 2026-11-30; the posts in the export are no longer imported.
const posts: Entry[] = [];

const ids = new Set<string>();
for (const e of [...pages, ...posts]) {
  if (ids.has(e.id)) throw new Error(`Duplicate path ${e.id}`);
  ids.add(e.id);
}

const outputs: Array<[string, string]> = [
  [resolve(OUT_DIR, 'pages.json'), `${JSON.stringify(pages, null, 2)}\n`],
  [REPORT, report(src, pages, posts)],
];

if (CHECK) {
  // The committed files must be exactly what the dataset produces.
  const stale = outputs.filter(([file, content]) => !existsSync(file) || readFileSync(file, 'utf8') !== content);
  if (stale.length) {
    console.error(`Generated content is stale or was edited by hand: ${stale.map(([f]) => f.replace(`${ROOT}/`, '')).join(', ')}. Run npm run import:content and commit the result.`);
    process.exit(1);
  }
  console.log(`Generated content is up to date with ${SOURCE.replace(`${ROOT}/`, '')} (${pages.length} pages).`);
} else {
  for (const [file, content] of outputs) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  console.log(`Imported ${pages.length} pages and ${posts.length} posts from ${SOURCE}`);
  console.log(`Wrote ${OUT_DIR}/pages.json and ${REPORT}`);
}
