# Content dataset

`public_content.json` is the filtered content dataset the site is generated from (`npm run import:content`) and verified against (`npm run verify:content`, `npm run verify`). It is produced by `npm run dataset:prepare` and must not be edited by hand.

| | |
|---|---|
| Source | WordPress WXR export 2026-11-30 (`bilkentuniversitycomputerengineeringdepartment.WordPress.2026-11-30.xml`) |
| SHA-256 of the source file | `4eb4d433feb583e3351a1136f6e52605a8d8dffe7585078afa9fe19432fe14cb` |
| SHA-256 of public_content.json | `f7f1ea0cd2eba4ec9e2cb8b98c47625d96d886f8fdea99b33a0d51293e8c8c31` |
| Published pages | 68 |
| Published posts | 164 |
| Navigation records | 3 |

## Filters applied

- Only published pages, posts and navigation records are kept. Private, draft, pending, scheduled, trashed and password-protected items, attachments and every other record type are dropped.
- HTML comments other than WordPress block delimiters are removed. On the live site they hide content (for example entries for former staff) that must not be republished. The removed text is not recorded anywhere in this repository.

Records left out of the source file: excluded by content rule: 1; status draft: 1; status private: 11; type attachment: 509; type wp_block: 1; type wp_global_styles: 1; type wp_template: 4; type wp_template_part: 3.

HTML comments removed: 19, on `/staff/` (3), `/tr/personel/` (6), `/part-time-instructors/` (5), `/tr/yari-zamanli/` (5).

The department keeps the original export. It must never be committed: it can contain private pages, drafts and hidden content.
