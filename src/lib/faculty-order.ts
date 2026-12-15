/**
 * Faculty lists on the research area pages, ordered by last name (Turkish
 * alphabet), whatever their order in WordPress. Used by the import and by
 * the content verification.
 */
const AREA_PAGE = /^\/(?:research-areas|tr\/arastirma-alanlari)\/[^/]+\/$/;
const LABEL_AND_LIST = /(<p\b[^>]*>\s*<strong>\s*(?:Faculty Members|[ÖO][ğg]retim Üyeleri)\s*<\/strong>\s*<\/p>(?:(?!<(?:p|h[1-6])\b)[\s\S])*?<ul\b[^>]*>)([\s\S]*?)(<\/ul>)/i;
const ITEM = /<li\b[^>]*>[\s\S]*?<\/li>/g;

const collator = new Intl.Collator('tr');
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const lastName = (name: string) => name.split(' ').at(-1) ?? '';

export const compareByLastName = (a: string, b: string) => collator.compare(lastName(a), lastName(b)) || collator.compare(a, b);

export function sortFaculty(html: string, path: string): string {
  if (!AREA_PAGE.test(path)) return html;
  if (!LABEL_AND_LIST.test(html)) throw new Error(`${path}: no faculty list found to sort`);
  return html.replace(LABEL_AND_LIST, (_, start: string, list: string, end: string) => {
    const sorted = (list.match(ITEM) ?? []).sort((a, b) => compareByLastName(text(a), text(b)));
    let i = 0;
    return start + list.replace(ITEM, () => sorted[i++]!) + end;
  });
}
