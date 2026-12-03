/**
 * One-time conversion of the WordPress-derived news, announcements and people
 * lists into the files the admin panel edits (see src/lib/cms.ts):
 *
 *   src/content/generated/posts.json      → src/content/posts/<lang>/<slug>.json
 *   the 16 people pages (pages.json HTML) → src/content/people/<group>/<slug>.json
 *
 * English and Turkish entries of a person are merged into one file (matched by
 * e-mail, then by name). Anything the conversion cannot place is listed, and
 * the script exits with an error, so nothing is lost silently.
 *
 * Already run on 2026-11-30; kept as the record of how the files were made.
 * Its input posts.json was removed in the same change (see the Git history).
 *
 *   npx tsx scripts/migrate-to-cms.ts            # write the files
 *   npx tsx scripts/migrate-to-cms.ts --dry-run  # only report
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { translationOverrides } from '../src/config/content-rules';
import { peopleGroups } from '../src/config/people';
import { nameKeyOf, TITLE } from '../src/lib/names';
import { parsePeople, type Inline, type Person } from '../src/lib/html/people';
import type { PersonFile, PostFile } from '../src/lib/cms';
import { postPath } from '../src/lib/cms';

const ROOT = resolve(import.meta.dirname, '..');
const DRY = process.argv.includes('--dry-run');
type Lang = 'en' | 'tr';
interface Entry {
  kind: string; lang: Lang; wpId: number; slug: string; path: string; title: string; publishedAt: string;
  categories: string[]; excerpt: string | null; translationGroup: string | null; html: string;
}

const pages = JSON.parse(readFileSync(join(ROOT, 'src/content/generated/pages.json'), 'utf8')) as Entry[];
const posts = JSON.parse(readFileSync(join(ROOT, 'src/content/generated/posts.json'), 'utf8')) as Entry[];
const problems: string[] = [];
const notes: string[] = [];
const files: Array<[string, unknown]> = [];

// ---------------------------------------------------------------- posts
const enOf = new Map<string, Entry>();
for (const tr of posts.filter((p) => p.lang === 'tr')) {
  const viaGroup = tr.translationGroup ? posts.find((p) => p.lang === 'en' && p.translationGroup === tr.translationGroup) : undefined;
  const override = translationOverrides.find(([, t]) => t === tr.path)?.[0];
  const en = viaGroup ?? (override ? posts.find((p) => p.path === override) : undefined);
  if (en) enOf.set(tr.path, en);
}
for (const p of posts) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug)) problems.push(`post ${p.path}: slug "${p.slug}" is not a plain file name`);
  if (postPath(p.lang, p.slug, p.categories) !== p.path) problems.push(`post ${p.path}: the path rule gives ${postPath(p.lang, p.slug, p.categories)}`);
  if (p.excerpt) problems.push(`post ${p.path}: has an excerpt; not expected`);
  const en = p.lang === 'tr' ? enOf.get(p.path) : undefined;
  const file: PostFile = {
    title: p.title,
    date: p.publishedAt,
    categories: p.categories as PostFile['categories'],
    ...(en ? { translationOf: en.slug } : {}),
    body: p.html,
    wpId: p.wpId,
  };
  files.push([`src/content/posts/${p.lang}/${p.slug}.json`, file]);
}
const unpaired = posts.filter((p) => (p.lang === 'tr' ? !enOf.has(p.path) : ![...enOf.values()].includes(p)));
notes.push(`${posts.length} posts; ${enOf.size} English–Turkish pairs; ${unpaired.length} without a translation: ${unpaired.map((p) => p.path).join(', ') || 'none'}`);

// ---------------------------------------------------------------- people
const index = { routePaths: new Set(pages.map((p) => p.path)), aliases: new Map(), langOf: new Map() } as never;
const text = (inlines: Inline[]) => inlines.map((i) => (i.type === 'email' ? `${i.user}@${i.domain}` : i.text)).join('').replace(/\s+/g, ' ').trim();

interface Extract { file: PersonFile; email?: string; lang: Lang; source: string }

function extract(p: Person, group: string, lang: Lang, page: string): Extract {
  const where = `${page} "${p.nameText}"`;
  const full = p.nameText.replace(/\s+/g, ' ').trim();
  const title = full.match(TITLE)?.[0].trim();
  const name = title ? full.slice(full.match(TITLE)![0].length).trim() : full;
  const file: PersonFile = { name };
  if (title) file.title = { [lang]: title };
  if (p.role) file.role = { [lang]: p.role };
  if (p.photo?.src) file.photo = p.photo.src;
  const set = (key: 'office' | 'phone' | 'advisor' | 'homepage', value: string) => {
    if (file[key] && file[key] !== value) problems.push(`${where}: two values for ${key}`);
    file[key] = value;
  };
  for (const line of p.lines) {
    const email = line.inlines.find((i) => i.type === 'email');
    const label = (line.label ?? '').toLocaleLowerCase('tr');
    if (email && email.type === 'email') {
      file.email = `${email.user}@${email.domain}`;
      const rest = line.inlines.filter((i) => i !== email && !(i.type === 'text' && !i.text.trim()));
      if (rest.length) problems.push(`${where}: text next to the e-mail address: ${text(rest)}`);
    } else if (line.kind === 'field' && /^(office|ofis|oda|room)$/.test(label)) set('office', text(line.inlines));
    else if (line.kind === 'field' && /^(phone|tel|telefon)$/.test(label)) set('phone', text(line.inlines));
    else if (line.kind === 'field' && /^(advisor|danışman)$/.test(label)) set('advisor', text(line.inlines));
    else if (line.kind === 'field' && /^(research areas|working areas)$/.test(label)) {
      if (label === 'working areas') notes.push(`${where}: "Working Areas" becomes "${peopleGroups[group]!.interestsLabel?.[lang]}"`);
      file.interests = { [lang]: text(line.inlines) };
    } else if (line.kind === 'links' && line.inlines.filter((i) => i.type === 'link').length === 1) {
      const link = line.inlines.find((i) => i.type === 'link')!;
      if (link.type === 'link') set('homepage', link.original);
    } else if (line.kind === 'text' && line.inlines.every((i) => i.type === 'text')) {
      if (group === 'graduate' || group === 'undergraduate') file.program = { [lang]: text(line.inlines) };
      else if (!file.interests) file.interests = { [lang]: text(line.inlines) };
      else problems.push(`${where}: second text line "${text(line.inlines)}"`);
    } else problems.push(`${where}: line not placed: ${line.kind} ${line.label ?? ''} ${text(line.inlines)}`);
  }
  return { file, email: file.email?.toLowerCase(), lang, source: where };
}

const slugify = (name: string) =>
  name
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const merge = (a: Record<string, string> | undefined, b: Record<string, string> | undefined) => (a || b ? { ...a, ...b } : undefined);

for (const [group, cfg] of Object.entries(peopleGroups)) {
  const lists = Object.fromEntries(
    (['en', 'tr'] as const).map((lang) => {
      const page = pages.find((p) => p.path === cfg.pages[lang]);
      if (!page) throw new Error(`page ${cfg.pages[lang]} not found`);
      return [lang, parsePeople(page.html, index).map((p) => extract(p, group, lang, cfg.pages[lang]))];
    }),
  ) as Record<Lang, Extract[]>;

  const used = new Set<Extract>();
  const findTr = (en: Extract) =>
    lists.tr.find((t) => !used.has(t) && en.email && t.email === en.email) ??
    lists.tr.find((t) => !used.has(t) && nameKeyOf(t.file.name) === nameKeyOf(en.file.name));

  const merged: Array<{ file: PersonFile; trIndex: number }> = [];
  lists.en.forEach((en, i) => {
    const tr = findTr(en);
    if (tr) used.add(tr);
    const f = { ...en.file };
    if (tr) {
      if (tr.file.name !== en.file.name) notes.push(`${group}: name "${en.file.name}" (EN) / "${tr.file.name}" (TR); keeping the English spelling`);
      for (const key of ['photo', 'email', 'office', 'phone', 'advisor', 'homepage'] as const) {
        const a = en.file[key];
        const b = tr.file[key];
        if (b && !a) f[key] = b;
        else if (a && b && a.toLowerCase() !== b.toLowerCase()) notes.push(`${group} ${en.file.name}: ${key} differs, EN "${a}" / TR "${b}"; keeping EN`);
      }
      f.title = merge(en.file.title as never, tr.file.title as never);
      f.role = merge(en.file.role as never, tr.file.role as never);
      f.program = merge(en.file.program as never, tr.file.program as never);
      f.interests = merge(en.file.interests as never, tr.file.interests as never);
    } else {
      f.languages = ['en'];
      notes.push(`${group}: "${en.file.name}" is only on the English page`);
    }
    merged.push({ file: f, trIndex: tr ? lists.tr.indexOf(tr) : -1 });
    void i;
  });
  for (const tr of lists.tr.filter((t) => !used.has(t))) {
    merged.push({ file: { ...tr.file, languages: ['tr'] }, trIndex: lists.tr.indexOf(tr) });
    notes.push(`${group}: "${tr.file.name}" is only on the Turkish page`);
  }
  const trOrder = merged.filter((m) => m.trIndex >= 0).sort((a, b) => a.trIndex - b.trIndex).map((m) => m.file.name);
  const enOrderOfPaired = merged.filter((m) => m.trIndex >= 0 && !m.file.languages).map((m) => m.file.name);
  if (JSON.stringify(trOrder.filter((n) => enOrderOfPaired.includes(n))) !== JSON.stringify(enOrderOfPaired)) {
    notes.push(`${group}: the Turkish page lists people in a different order; the English order is kept`);
  }

  const slugs = new Set<string>();
  merged.forEach(({ file }, i) => {
    let slug = slugify(file.name);
    while (slugs.has(slug)) slug = `${slug}-2`;
    slugs.add(slug);
    const clean = Object.fromEntries(Object.entries({ ...file, order: (i + 1) * 10 }).filter(([, v]) => v !== undefined)) as unknown as PersonFile;
    files.push([`src/content/people/${group}/${slug}.json`, clean]);
  });
  notes.push(`${group}: ${merged.length} people (${lists.en.length} on the English page, ${lists.tr.length} on the Turkish page)`);
}

// ---------------------------------------------------------------- write
for (const n of notes) console.log(`- ${n}`);
if (problems.length) {
  console.error(`\n${problems.length} problems:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
const existing = files.filter(([f]) => existsSync(join(ROOT, f)));
if (!DRY && existing.length) {
  console.error(`${existing.length} files already exist (e.g. ${existing[0]![0]}); the conversion runs only once.`);
  process.exit(1);
}
if (!DRY) {
  for (const [file, data] of files) {
    mkdirSync(dirname(join(ROOT, file)), { recursive: true });
    writeFileSync(join(ROOT, file), `${JSON.stringify(data, null, 2)}\n`);
  }
}
console.log(`\n${DRY ? 'Would write' : 'Wrote'} ${files.length} files.`);
