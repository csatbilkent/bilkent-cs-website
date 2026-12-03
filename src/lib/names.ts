/**
 * Comparing and splitting people's names (no Astro APIs, so scripts can use it too).
 */

/** Lower-case, accent-free words for comparing names across pages. */
export function nameKey(text: string): string[] {
  return text
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export const nameKeyOf = (text: string) => nameKey(text).join(' ');

/** Academic titles written in front of a name ("Prof. Dr.", "Dr. Öğr. Üyesi"). */
export const TITLE = /^((?:Prof\.|Assoc\.|Asst\.|Assist\.|Res\.|Dr\.|Engr\.|Doç\.|Öğr\.\s*Üyesi)\s*)+/;
