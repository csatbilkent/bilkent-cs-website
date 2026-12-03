/**
 * Text derived from an item's HTML body: the plain-text summary shown in
 * listings and meta descriptions, and the uploads it references. Shared by the
 * WordPress importer and the admin-edited content (src/lib/cms.ts), so both
 * produce the same summaries.
 */
import { load } from 'cheerio';
import type { AnyNode } from 'domhandler';

// WordPress builds automatic excerpts from the first 55 words.
export const SUMMARY_WORDS = 55;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

const BLOCK = new Set(['p', 'div', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'hr', 'tr', 'td', 'th', 'table', 'blockquote', 'section', 'pre', 'dt', 'dd']);

/**
 * Running text for excerpts, as WordPress builds them: inline markup joins
 * without extra spaces, block boundaries become spaces, and images, captions,
 * embeds and tables are left out. E-mail addresses are dropped, because
 * excerpts end up in meta descriptions where the page's anti-harvesting markup
 * does not apply.
 */
export function excerptText(html: string): string {
  const $ = load(html, null, false);
  $('figure, figcaption, iframe, script, style, .wp-block-embed, .wp-block-embed__wrapper, table, span.e-mail').remove();
  $('a[href^="mailto:"]').remove();
  const parts: string[] = [];
  const walk = (nodes: AnyNode[]) => {
    for (const node of nodes) {
      if (node.type === 'text') parts.push((node as unknown as { data: string }).data);
      else if (node.type === 'tag') {
        const block = BLOCK.has(node.name);
        if (block) parts.push(' ');
        walk(node.children);
        if (block) parts.push(' ');
      }
    }
  };
  walk($.root().toArray().flatMap((r) => ('children' in r ? r.children : [])));
  return decodeEntities(parts.join(''))
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?)])/g, '$1')
    .trim();
}

/** The first SUMMARY_WORDS words; an ellipsis only when a sentence is cut. */
export function summarise(text: string): string {
  const words = text.split(' ').filter(Boolean);
  if (words.length <= SUMMARY_WORDS) return words.join(' ');
  const cut = words.slice(0, SUMMARY_WORDS).join(' ').replace(/[,;:\-–—]+$/, '');
  return /[.!?…]["”’)]?$/.test(cut) ? cut : `${cut}…`;
}

export function mediaRefs(html: string): string[] {
  const found = new Set<string>();
  for (const m of html.matchAll(/(?:src|href)="(\/wp-content\/uploads\/[^"]+)"/g)) found.add(m[1]!);
  for (const m of html.matchAll(/srcset="([^"]*)"/g)) {
    for (const candidate of m[1]!.split(',')) {
      const url = candidate.trim().split(/\s+/)[0];
      if (url?.startsWith('/wp-content/uploads/')) found.add(url);
    }
  }
  return [...found].sort();
}
