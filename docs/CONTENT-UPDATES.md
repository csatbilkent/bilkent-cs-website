# Updating the site

There are two ways content gets onto the site:

- **News, announcements and people** are edited in the site's own **admin panel** (`/admin/`). A save is published automatically a few minutes later. This replaced WordPress for these on 2026-11-30: changes made to posts or people pages in WordPress are **no longer picked up**.
- **All other pages** (About, Education, Research, ...) still come from a **snapshot** of WordPress. When they change there, someone runs the procedure further below.

## The admin panel (news, announcements, people)

Address: `https://csatbilkent.github.io/bilkent-cs-website/admin/` (on the final domain: `https://<domain>/admin/`). It is [Sveltia CMS](https://github.com/sveltia/sveltia-cms), version 0.268.0, set up in `public/admin/config.yml`.

### Who can use it, and signing in

The admin saves into the GitHub repository, so every editor needs a **GitHub account with write access** to `csatbilkent/bilkent-cs-website`. To add an editor, an owner of the `csatbilkent` organisation invites their GitHub account (repository → Settings → Collaborators and teams; a team such as "website editors" with the *Write* role is easiest to manage). Removing them from it removes their access.

Signing in:

- **Now: "Sign In with Token".** The editor creates a personal access token on GitHub (Settings → Developer settings → Personal access tokens → Fine-grained tokens): repository access *Only select repositories* → `bilkent-cs-website`, permission **Contents: Read and write**, an expiry date. They paste it into the admin's sign-in screen. The token stays in their browser; treat it like a password.
- **Later: a "Sign in with GitHub" button.** This needs a small sign-in service that an organisation owner sets up once:
  1. Deploy the free [Sveltia CMS Authenticator](https://github.com/sveltia/sveltia-cms-auth) on Cloudflare Workers.
  2. Register a GitHub OAuth App in the `csatbilkent` organisation with that service's callback URL.
  3. Add `base_url: https://<the worker address>` under `backend:` in `public/admin/config.yml`.

  The authenticator's README has the step-by-step instructions.
- **Locally, without signing in** (for testing): run `npm run dev`, open `http://localhost:4321/admin/index.html` in Chrome or Edge (locally the `index.html` is needed; online `/admin/` works), and choose **Work with Local Repository**, then select the project folder. Changes are written to the files on disk and nothing is committed or published until you commit and push.

### What is in it

| List in the admin | Files | Shown on |
|---|---|---|
| News & Announcements (English) | `src/content/posts/en/<slug>.json` | `/news/`, `/announcements/`, the homepage, RSS |
| Haberler ve Duyurular (Türkçe) | `src/content/posts/tr/<slug>.json` | `/tr/haberler/`, `/tr/duyurular/`, the Turkish homepage |
| People: Faculty Members, Instructors, Administration, Students, ... | `src/content/people/<group>/<slug>.json` | the people page of that group, in both languages |
| Pages: Exchange, Summer Training | `src/content/site-pages/<slug>.json` | `/exchange/` and `/summer-training/` (English only; moved from the department server's `~exchange` and `~staj` on 2026-12-18) |

- **A news item in both languages:** create the English item first, then the Turkish one, and pick the English item in its **English version** field. The language switch then links the two. The file name (and URL) is made from the title when the item is first saved.
- **Category:** News, Announcements or Uncategorized decides the list it appears in and its URL (`/news/<slug>/`, `/announcements/<slug>/`, ...). An item in both News and Announcements has its URL under News.
- **Photos:** the optional *Photo* field is shown above the text and used as the thumbnail in lists. Uploads are converted to WebP and stored in `public/wp-content/uploads/cms/`.
- **People:** one entry per person and page. Name without the title; title, role, program and interests have an English and a Turkish box (if one is empty, the other is shown on both pages). *Position on the page* orders the list (existing people are numbered 10, 20, 30, ...). *Show on* can limit a person to the English or the Turkish page. Someone listed on two pages (e.g. the Department Chair under Administration and under Faculty Members) has one entry in each list.
- **Removing a person or a news item:** delete the entry. Its photo stays in the repository and is listed as unused in `reports/content-source.md`; delete the file there if it is no longer needed.
- **Research areas** shown on faculty cards still come from the research-area pages (WordPress), matched by name.

### Publishing, and when something goes wrong

Every save is a commit to `main` under the editor's GitHub name. GitHub Actions ("Verify and deploy") then runs all the checks and, if they pass, publishes the site, usually within 5 to 10 minutes. If a check fails (for example a link in the text points nowhere), **nothing is published** and the run is red under the repository's **Actions** tab, with the reason in its log and in the `verification-reports` attached to the run. Fix the item in the admin and save again.

Old news items migrated from WordPress keep their WordPress HTML. Editing them in the rich-text view may simplify their markup (for example image alignment classes); the *raw* view keeps the HTML exactly as written.

## Pages from WordPress

The pages other than news and people are generated from a snapshot of the WordPress content. Nothing connects the static site to WordPress automatically. When department staff change those pages in WordPress, someone runs the procedure below and publishes the result. Every step here is implemented and tested (`npm run test:dataset`, `npm run verify:content`, `npm run verify`, `npm run qa:browser`). None of them writes to WordPress.

Automatic synchronisation is **not implemented**; see "Possible later improvements" at the end.

### What is generated from what

```
WordPress  ──Tools → Export (WXR .xml)──▶  npm run dataset:prepare ──▶ migration/source/public_content.json   (committed)
                                                                            │
                                     npm run import:content ◀────────────────┘
                                            │
                                            ▼
                 src/content/generated/pages.json + docs/CONTENT-INVENTORY.md                            (committed)
WordPress uploads ──npm run fetch:media -- --download──▶ public/wp-content/uploads/                     (committed)
                                            │
     npm run build ──▶ dist/ ──▶ npm run verify:content · npm run verify · npm run qa:browser ──▶ GitHub (CI) ──▶ published on push to main
```

- **Edited in WordPress:** pages (except the people lists on the people pages), and the images and documents they use. Posts in the export are ignored.
- **Edited in the admin panel:** news, announcements and people (see above).
- **Edited in this repository:** menus (`src/config/navigation.ts`), contact details and homepage cards (`src/config/site.ts`), interface wording (`src/i18n/ui.ts`), people-page settings (`src/config/people.ts`), content decisions such as link corrections, redirects, translation pairs and dead links (`src/config/content-rules.ts`), and text alternatives for informational images (`src/config/image-text.ts`).

### Procedure (about 15 minutes, plus review)

Requirements: the project checked out, Node.js as pinned in `.nvmrc` (22.23.4; any version allowed by `package.json` "engines" works), and `npm ci` run once.

1. **Export from WordPress.** In WordPress: Tools → Export → All content → Download Export File. Save the `.xml` file **outside** the project folder. It contains private pages and drafts, and must never be committed.

2. **Make the filtered dataset.**
   ```bash
   npm run dataset:prepare -- ~/Downloads/bilkentcs.WordPress.2026-12-01.xml
   ```
   This keeps only published pages, posts and navigation records. It removes hidden HTML comments (for example commented-out former staff) and records the provenance in `migration/source/README.md`. It prints how many records were left out and why.

3. **Regenerate the site content.**
   ```bash
   npm run import:content
   ```
   This rewrites `src/content/generated/pages.json` and `docs/CONTENT-INVENTORY.md`. Review the change with `git diff --stat` and `git diff src/content/generated/`. Every change should be one the department made.

4. **Copy new images and documents.**
   ```bash
   npm run fetch:media                 # lists referenced files that are missing
   npm run fetch:media -- --download   # copies them read-only from the live site
   ```
   This downloads only files the content references and that are not in the project yet. A file replaced in WordPress under the **same name** is not detected: copy it by hand into `public/wp-content/uploads/` at the same path. If a file is no longer used, `npm run verify:content` lists it as a warning (in `reports/content-source.md`). Delete it if nothing needs it, because it may be unpublished material.

5. **Build and verify.**
   ```bash
   npm run build
   npm run verify:content    # generated pages = dataset, admin files valid, used media present
   npm run verify            # routes, links, language pairs, word-level parity
   npx playwright install chromium   # once per machine
   npm run qa:browser        # every page at 390 and 1366 px: errors, layout, accessibility
   npm run inventory:assets  # refresh docs/ASSET-INVENTORY.md
   ```
   All four checks must pass. Their reports are in `reports/`.

6. **Handle what the checks report.** Typical cases:

   | Check message | What to do |
   |---|---|
   | A new page has no translation pair | If it is the translation of an existing item, link the two in WordPress (Polylang) and export again, or add the pair to `translationOverrides`. |
   | A link has no target, or a dead external link | Fix it in WordPress, or record the decision in `content-rules.ts` (`linkFixes`, `legacyRedirects`, `deadLinks`). |
   | A new image carries information (chart, poster, table) | Add alt text in WordPress, or add a text alternative to `src/config/image-text.ts`. |
   | `text alternative for …, which no page shows` | The image was removed from the content. Delete its entry in `image-text.ts`. |
   | `migration/source/public_content.json`: SHA-256 does not match | The dataset was edited by hand. Regenerate it with step 2. |

7. **Commit and push.**
   ```bash
   git add -A && git commit -m "Content update from WordPress export of 2026-12-01" && git push
   ```
   GitHub Actions repeats all checks on the push (workflow "Verify and deploy").

8. **Publish.** The push publishes the site automatically when the checks pass (Actions → Verify and deploy). See `DEPLOYMENT.md`.

Every 3–6 months, also run `npm run links:external` to check the external links. It writes `reports/external-links.md`. Confirmed dead links go to `deadLinks` in `content-rules.ts`, or better, are fixed in WordPress.

## Possible later improvements (not implemented)

Each of these would be new work, and is described only so the department can decide:

- **Scheduled export through the WordPress REST API.** A script could read `/wp-json/wp/v2/pages` and `/wp-json/wp/v2/posts` (published items only) and write the same dataset format. Polylang translation links need Polylang Pro's REST support or a small plugin. A scheduled GitHub Actions job could open a pull request with the result, and the existing checks would gate it. Not built: the REST output (rendered HTML) differs from the export (block markup), and that difference has to be handled and tested first.
- **The remaining pages in the admin panel.** News, announcements and people moved to the admin panel on 2026-11-30. The other pages could follow, which would retire WordPress for this site completely.
