/**
 * Decisions about the source content that cannot be derived automatically.
 * Each rule says why it exists; all of them appear in the generated reports
 * (npm run verify), so none of them changes content silently.
 */
import { peopleGroups } from './people';

export interface LinkFix {
  to: string;
  reason: string;
}

/** Links in the content whose target is wrong in the source itself. */
export const linkFixes: Record<string, LinkFix> = {
  '/tr.linkedin.com/pub/huseyin-ozgur-tan-phd/11/19a/285': {
    to: 'https://tr.linkedin.com/pub/huseyin-ozgur-tan-phd/11/19a/285',
    reason: 'The source omits "https://", so on the live site the link resolves to a 404 under w3.cs.bilkent.edu.tr.',
  },
  // The table of contents of /tr/universite-adaylarina/ points to the sections of the
  // old long version. The page now has "Meslek Tanıtım Sunumu" (#sunum) and
  // "Mezunlarımızdan Mesajlar" (#alumni) again (see pageOverrides); the other nine
  // sections are not on the page, so those links lead to the page itself.
  // Original links, to restore once the sections exist again (then delete this rule):
  //   /tr/universite-adaylarina/#whatis      Bilgisayar Mühendisliği Nedir?
  //   /tr/universite-adaylarina/#domains     Bilgisayar Mühendisleri Nerelerde Çalışabilir?
  //   /tr/universite-adaylarina/#whycs       Neden Bilgisayar Mühendisliği?
  //   /tr/universite-adaylarina/#whybilkent  Neden Bilkent Üniversitesi Bilgisayar Mühendisliği?
  //   /tr/universite-adaylarina/#education   Bilkent Üniversitesinde Bilgisayar Mühendisliği Eğitimi
  //   /tr/universite-adaylarina/#exchange    Değişim Programları
  //   /tr/universite-adaylarina/#diploma     Diploma
  //   /tr/universite-adaylarina/#aftergrad   Mezuniyetten Sonra
  //   /tr/universite-adaylarina/#research    Bilgisayar Mühendisliğinde Araştırma Alanlarından Bazıları
  // Each corrected link also keeps its original href in a data-link-fixed attribute,
  // and `npm run verify` lists them under "Corrected links" in reports/link-report.md.
  ...Object.fromEntries(
    ['whatis', 'domains', 'whycs', 'whybilkent', 'education', 'exchange', 'diploma', 'aftergrad', 'research'].map((id) => [
      `/tr/universite-adaylarina/#${id}`,
      {
        to: '/tr/universite-adaylarina/',
        reason: `Section "#${id}" is not on the page (it was on the old long version); links to the page itself.`,
      },
    ]),
  ),
};

/**
 * Old URLs that WordPress redirects to a current page, checked against the
 * live site on 2026-11-01. They become redirect pages and are used to resolve
 * links in the content.
 */
export const legacyRedirects: Record<string, string> = {
  // WordPress "old slug" redirect.
  '/tr/duyurular/lisans-arastirma-olanaklari/': '/tr/duyurular/lisans-arastirma-olanaklari-bahar-2025/',
  // Linked from the "Side menu" navigation record; WordPress guessed the slug.
  '/en/instructor-position/': '/instructor-positions/',
  // The graduate programs page exists in English only; WordPress answers the Turkish path with it.
  '/tr/graduate-programs/': '/graduate-programs/',
};
// Category archives also answer under WordPress's /category/ and /tr/category/
// bases, including their page/N/ pages; src/lib/routes.ts generates those redirects
// from wpPath in src/config/categories.ts.

/**
 * Old URLs that still get a redirect page for visitors, but that content links
 * should not follow: the redirect target is a different item than the link meant.
 */
export const unresolvedInContent: Record<string, string> = {
  '/tr/duyurular/lisans-arastirma-olanaklari/':
    'Listed on /tr/universite-adaylarina/ as an earlier semester than Spring 2025, but WordPress redirects it to the Spring 2025 post, which the same list already links. The original post is not in the export.',
};

/**
 * External links whose target no longer exists. They were confirmed by two
 * separate checks on 2026-11-01 (`npm run links:external`). The link text is kept
 * and shown without a link, like unresolved internal links. Remove an entry once
 * the link is corrected in WordPress.
 */
export const deadLinks: Record<string, string> = {
  'http://alkanlab.org/support-asbu.html': 'HTTP 404 (page not found)',
  'http://alkanlab.org/support-tubitak1001-115e596.html': 'HTTP 404 (page not found)',
  'http://bdrl.cs.bilkent.edu.tr/cill': 'the domain no longer exists',
  'http://bdrl.cs.bilkent.edu.tr/sensorhex': 'the domain no longer exists',
  'http://bilnews.bilkent.edu.tr/cs-students-go-to-moscow-for-icpc/': 'HTTP 404 (page not found)',
  'http://bulut.aygunes.bilkent.edu.tr/cs421': 'the domain no longer exists',
  'http://donut.cs.bilkent.edu.tr/support-tubitak1001-215e172.html': 'HTTP 404 (page not found)',
  'http://europa.eu.int/comm/education/programmes/socrates/erasmus/erasmus_en.html': 'the domain no longer exists',
  'http://europa.eu.int/comm/index_en.htm': 'the domain no longer exists',
  'http://europa.eu.int/comm/research/fp6/index_en.html': 'the domain no longer exists',
  'http://europa.eu.int/comm/research/fp6/mariecurie-actions/action/fellow_en.html': 'the domain no longer exists',
  'http://homes.cs.washington.edu/~selim': 'HTTP 404 (page not found)',
  'http://neuravision.github.io/': 'HTTP 404 (page not found)',
  'http://russell.bilkent.edu.tr/': 'the domain no longer exists',
  'http://taziye.bilkent.edu.tr/DavidDavenport/': 'HTTP 404 (page not found)',
  'http://usenmez.bilkent.edu.tr/': 'the domain no longer exists',
  'http://www.cs.bilkent.edu.tr/~agursoy/eeeag247.html': 'HTTP 404 (page not found)',
  'http://www.cs.bilkent.edu.tr/~aykanat/projects/103E028.html': 'HTTP 404 (page not found)',
  'http://www.cs.bilkent.edu.tr/~aykanat/projects/see-grid.html': 'HTTP 404 (page not found)',
  'http://www.cs.bilkent.edu.tr/~ilyas/EEEAG-244.html': 'HTTP 404 (page not found)',
  'http://www.cs.bilkent.edu.tr/~mustafa.ozdal/projects/msca.htm': 'HTTP 404 (page not found)',
  'http://www.cs.bilkent.edu.tr/~oulusoy/cs532.html': 'HTTP 404 (page not found)',
  'http://www.cs.bilkent.edu.tr/~s.rahimzadeh/CS223.html': 'HTTP 404 (page not found)',
  'http://www.dpt.gov.tr/': 'the domain no longer exists',
  'http://www.dpt.gov.tr/ing/': 'the domain no longer exists',
  'http://www.ee.washington.edu/research/isl/': 'HTTP 404 (page not found)',
  'http://www.ictmedia.com.tr/News/Index/9729/-stm-ctf-bu-yil-uluslararasi-bir-etkinlige-donustu': 'HTTP 404 (page not found)',
  'http://www.nlp.cs.bilkent.edu.tr/': 'the domain no longer exists',
  'http://www.provost.bilkent.edu.tr/publ/jrlpubs/JCS.htm': 'HTTP 404 (page not found)',
  'http://www.sukrutorun.com/': 'the domain no longer exists',
  'https://atauni.edu.tr/tolga-aydin': 'HTTP 404 (page not found)',
  'https://catalog.bilkent.edu.tr/instructor/i11639.html': 'HTTP 404 (page not found)',
  'https://catalog.bilkent.edu.tr/instructor/i11655.html': 'HTTP 404 (page not found)',
  'https://ec.europa.eu/programmes/horizon2020/en/h2020-section/marie-sklodowska-curie-actions': 'HTTP 404 (page not found)',
  'https://edizsaykol.weebly.com/': 'HTTP 404 (page not found)',
  'https://obss.com.tr/academic/': 'HTTP 404 (page not found)',
  'https://rubberduck.bilkent.online/query': 'the domain no longer exists',
  'https://upsideagency.pro/': 'the domain no longer exists',
  'https://www.sfari.org/funded-project/spatio-temporal-gene-discovery-for-autism-spectrum-disorder/': 'HTTP 404 (page not found)',
  'https://www.sfari.org/funded-project/speeding-up-autism-gene-discovery-via-deep-multitask-learning-of-data-from-cohorts-of-comorbid-neurodevelopmental-and-neuropsychiatric-disorders/': 'HTTP 404 (page not found)',
  'https://www.yok.gov.tr/Documents/Yayinlar/Yayinlarimiz/2019/gelecegin-meslekleri-calismalari/index.html': 'HTTP 404 (page not found)',
};

/**
 * Pages that are translations of each other but are not linked as such in
 * WordPress (no shared Polylang translation group).
 */
export const translationOverrides: Array<[en: string, tr: string]> = [
  ['/research-areas/security-and-privacy/', '/tr/arastirma-alanlari/guvenlik-ve-gizlilik/'],
  // News and announcements are paired in the admin (translationOf), not here.
];

export interface PageOverride {
  /** HTML file, relative to the project folder, used instead of the page body in the export. */
  file: string;
  reason: string;
}

/**
 * Pages whose body on the new site is not the one in the WordPress export.
 * `npm run import:content` uses the file instead, and `npm run verify:content`
 * checks the generated page against the file. Remove a rule once WordPress has
 * the same content again (then re-export).
 */
export const pageOverrides: Record<string, PageOverride> = {
  '/undergraduate-programs/': {
    file: 'src/content/overrides/undergraduate-programs.html',
    reason:
      'Corrected text from Prof. Doğrusöz, received by Elyar on 2026-12-04: "Educational Objectives for Undergraduate Program" with the four undergraduate objectives. The page in WordPress still has the graduate program objectives. The rest of the page is unchanged.',
  },
  '/tr/universite-adaylarina/': {
    file: 'src/content/overrides/tr-universite-adaylarina.html',
    reason:
      'Decided by Elyar on 2026-12-04: the page rewritten on 2026-11-10 up to "Mezunlarımızdan Mesajlar", followed by the alumni messages (with photos) of the old long version, which was deleted from WordPress by mistake. The old text is from the WordPress export of 2026-11-01. The presentation link and picture of the old version are kept under "Meslek Tanıtım Sunumu" (the new text refers to "the link below" but had none). The headings "Meslek Tanıtım Sunumu" and "Mezunlarımızdan Mesajlar" have the ids #sunum and #alumni so the table of contents reaches them.',
  },
};

/**
 * Published WordPress pages and posts deliberately left out of the new site,
 * by path. `npm run dataset:prepare` drops them from the dataset and counts
 * them in migration/source/README.md.
 */
export const excludedContent: Record<string, string> = {
  '/tr/universite-adaylarina2/':
    'Old long version of "Üniversite Adaylarına", kept on the live site after the page was rewritten on 2026-11-10. The current version is /tr/universite-adaylarina/ (English: /undergraduate-programs/).',
};

/**
 * Turkish pages whose body is written in English (same as on the live site).
 * Their content is marked lang="en" so screen readers pronounce it correctly.
 */
export const englishBodyPages = new Set(['/tr/projeler/', '/tr/yayinlar/', '/tr/gruplar/']);

/**
 * Pages whose body is a list of people, rendered as a structured directory
 * from the admin's person files (src/config/people.ts, src/content/people/).
 */
export const peoplePages = new Set(Object.values(peopleGroups).flatMap((g) => [g.pages.en, g.pages.tr]));
