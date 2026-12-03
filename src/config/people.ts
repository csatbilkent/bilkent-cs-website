/**
 * The people pages and the person files behind them (src/content/people/<group>/).
 * Each group is one page in each language; the admin panel has one list per group.
 */
type Lang = 'en' | 'tr';

export interface PeopleGroup {
  /** Name in the admin panel. */
  label: string;
  pages: Record<Lang, string>;
  /** Compact cards with small round photos (student lists). */
  dense?: boolean;
  /** Text of the homepage link. */
  homepageLabel: Record<Lang, string>;
  /** Show interests as a labelled field instead of a plain line. */
  interestsLabel?: Record<Lang, string>;
}

export const peopleGroups: Record<string, PeopleGroup> = {
  administrative: {
    label: 'Administration',
    pages: { en: '/administrative/', tr: '/tr/idari/' },
    homepageLabel: { en: 'Personal Webpage', tr: 'Kişisel Sayfa' },
  },
  faculty: {
    label: 'Faculty Members',
    pages: { en: '/faculty-members/', tr: '/tr/ogretim-uyeleri/' },
    homepageLabel: { en: 'Homepage', tr: 'Kişisel Sayfası' },
  },
  instructors: {
    label: 'Full-time Instructors',
    pages: { en: '/instructors/', tr: '/tr/ogretim-gorevlileri/' },
    homepageLabel: { en: 'Homepage', tr: 'Kişisel Sayfa' },
  },
  'part-time': {
    label: 'Part-time Instructors',
    pages: { en: '/part-time-instructors/', tr: '/tr/yari-zamanli/' },
    homepageLabel: { en: 'Homepage', tr: 'Kişisel Sayfa' },
    interestsLabel: { en: 'Research Areas', tr: 'Araştırma Alanları' },
  },
  staff: {
    label: 'Administrative Staff',
    pages: { en: '/staff/', tr: '/tr/personel/' },
    homepageLabel: { en: 'Personal Webpage', tr: 'Kişisel Sayfa' },
  },
  graduate: {
    label: 'Graduate Students',
    pages: { en: '/graduate-students/', tr: '/tr/lisansustu-ogrenciler/' },
    dense: true,
    homepageLabel: { en: 'Homepage', tr: 'Kişisel Sayfa' },
  },
  undergraduate: {
    label: 'Undergraduate Students (class representatives)',
    pages: { en: '/undergraduate-students/', tr: '/tr/lisans-ogrencileri/' },
    dense: true,
    homepageLabel: { en: 'Homepage', tr: 'Kişisel Sayfa' },
  },
  retired: {
    label: 'Retired Faculty Members',
    pages: { en: '/retired-faculty-members/', tr: '/tr/emekli-ogretim-uyeleri/' },
    homepageLabel: { en: 'Homepage', tr: 'Kişisel Sayfa' },
  },
};

/** Field labels on the people pages (shown to screen readers where an icon stands in). */
export const personLabels: Record<'email' | 'office' | 'phone' | 'advisor', Record<Lang, string>> = {
  email: { en: 'E-mail', tr: 'E-posta' },
  office: { en: 'Office', tr: 'Ofis' },
  phone: { en: 'Phone', tr: 'Telefon' },
  advisor: { en: 'Advisor', tr: 'Danışman' },
};

/** The group whose page is at this path, if any. */
export function groupOfPage(path: string): { key: string; lang: Lang } | undefined {
  for (const [key, g] of Object.entries(peopleGroups)) {
    for (const lang of ['en', 'tr'] as const) if (g.pages[lang] === path) return { key, lang };
  }
  return undefined;
}
