# Badger State Tile — website

Canonical source repository for the Badger State Tile website
(BadgerStateTile.com). This repository is the single source of truth
regardless of which AI platform or developer works on the site. Do not
create a replacement repository or a parallel copy of the site.

- Owner: the business owner. All source files, the domain, and hosting
  accounts belong to the owner; collaborators get revocable access.
- Status: V1 preview, not launched. The domain is not yet connected to
  a production host, and the contact/quote forms are disabled previews
  until form delivery is configured and tested. See "Launch blockers."
- Repository visibility: private. Keep it private — it contains
  unpublished copy, photos, and business plans.

## Architecture

Plain static website preview, with no CMS or paid frontend dependencies. The proposed production host uses a small build step and a protected, optional form backend; the static site is portable. See INQUIRY_DEPLOYMENT.md.

- Pages: `index.html`, `projects.html`, `gallery.html`,
  `showers.html`, `backsplashes.html`, `other.html`, `about.html`,
  `faq.html`, `contact.html`, `quote.html`
- `style.css` — all styling. `site.js` — navigation, hero slideshow,
  and form-preview behavior.
- `logo.webp` — official logo (see Brand). `featured.mp4` — muted
  hero/promo video. Project photos are optimized WebP files named by
  category (`showers-*.webp`, `backsplashes-*.webp`, `other-*.webp`).
- `WEBSITE_PLAN.md` — approved design and inquiry-handling decisions
  from 2026-12-12. Read it before changing forms or inquiry flow.

Preview locally by serving this folder with any static web server
(opening `index.html` from disk also works, with the accompanying
files intact).

## Brand specifications

- Business presented publicly as **Badger State Tile**. Do not display
  an LLC designation on the site.
- Official logo: white serif wordmark with gold "TILE" and a gold
  Wisconsin outline on black (`logo.webp`). This supersedes any
  earlier logo concepts.
- Palette: black, white, charcoal, subtle matte gold accents. Warm
  neutrals come through photography, not added color.
- Photography: real project photos only. No stock photos, no badger
  mascots, no generic construction imagery. Homepage shows finished
  work only; before/process photos belong in project galleries.
- **No personal name anywhere in Badger State Tile marketing** — this
  website included. Business name and contact only. Do not publish a
  personal email address on the site.
- Publishable contact: call or text **920-659-3353**;
  BadgerStateTile.com and info@badgerstatetile.com.
- Approved line: "Locally owned. Professionally installed."
- Banned slogan — never use: "I show up. I care. I do it right."
- Copy voice: straightforward, confident, professional, like a real
  local contractor. Short copy; let the photos show quality. No
  generic reliability claims, cheaper-contractor comparisons,
  competitor references, storytelling, or clichés.
- Keep this brand separate from the owner's other businesses. Do not
  cross-promote or use media carrying another business's branding.
- Do not claim credentials (licensed/insured), availability, response
  times, testimonials, or project locations that the owner has not
  confirmed.

## Services and service area

Specialty tile installation only — not a general remodeler:

- Custom tile showers, kitchen backsplashes, bathroom tile, fireplace
  surrounds and custom tile features, select tile flooring.
- Home base: Appleton and the Fox Cities (Neenah, Menasha, Kaukauna,
  Little Chute, Greenville, Hortonville, surrounding communities).
- The approved eleven-county service area is in WEBSITE_PLAN.md; larger or unique projects outside the area may be considered.
- Customers: homeowners, plus general contractors, remodelers, custom
  home builders, and interior designers needing a tile subcontractor.

## Approved decisions

- Photo-led portfolio and lead-generation site; evergreen and
  low-maintenance. Let the work speak for itself.
- Navigation: Home, Projects, About, FAQ, Contact,
  Request a Quote — sticky, with Request a Quote visually distinct.
  Gallery categories double as service landing pages; no separate Services page.
- Separate Contact and Request a Quote paths. Contractors, builders,
  and designers get an inquiry path without irrelevant homeowner
  questions.
- Contact-preference and SMS-consent wording approved 2026-12-12 is in
  `WEBSITE_PLAN.md` and the form previews. Do not weaken the consent
  language. No unsolicited calls or marketing enrollment.
- Never generate automatic binding prices or accept a project without
  owner review.
- Local SEO for Appleton/Fox Valley (tile installer, custom showers,
  backsplash installation) with descriptive titles, meta descriptions,
  image filenames and alt text — no keyword stuffing, no repetitive
  location pages, no low-quality articles.
- Mobile-first: responsive layout, fast optimized media, click-to-call,
  swipeable galleries, accessible forms.

## Workflow — how changes happen

1. Every change starts on its own branch from `main`
   (e.g. `docs/readme-workflow`, `copy/brand-compliance`,
   `feature/gallery-lightbox`). Never commit directly to `main`.
2. Open a pull request describing what changed and why. Where hosting
   provides branch previews, link the preview in the pull request.
3. The owner reviews and approves the exact change. Only approved
   changes merge into `main`. An earlier approval does not carry over
   to a revised version.
4. Production deploys from `main` only, after merge. Verify the live
   pages, mobile layout, click-to-call, and a test form submission
   after each deploy.
5. Record new approved decisions in this README or `WEBSITE_PLAN.md`
   in the same pull request, so the next platform or developer
   inherits them.
6. Rollback: revert the merge commit on `main` and redeploy. History
   is never rewritten.

This applies equally to Muse, ChatGPT, and human developers. Whoever
works here reads this README and `WEBSITE_PLAN.md` first.

## Deployment

- Hosting: not yet chosen for production. Requirements: account in
  the owner's name, deploys from this repository's `main` branch,
  branch preview deployments, custom domain with HTTPS, commercial
  use permitted, no unnecessary subscriptions. Confirm all recurring
  costs with the owner in writing before deploying.
- Domain: BadgerStateTile.com, registered at GoDaddy in the owner's
  name. Point DNS at the host only after the owner approves the final
  preview and costs. Email DNS records (custom-domain mail) must be
  preserved when DNS changes.
- Form delivery: not yet configured. Options under consideration are
  recorded in the cleanup plan: the Google Sheets CRM architecture in
  `WEBSITE_PLAN.md`, or a simpler host form service first. Whichever
  is chosen needs spam protection, owner notification, a recorded
  inquiry, and an end-to-end test (including photo upload) before
  launch. Form delivery must stay a replaceable connection so the
  site remains portable.
- Secrets and customer data never go in this repository — no
  credentials, tokens, inquiry records, or customer information, even
  though the repository is private.

## Maintenance

- Adding project photos: export optimized WebP (roughly 1600px on the
  long edge for gallery, smaller for cards), descriptive filename and
  alt text, finished result as the project's primary image. Add via
  branch and pull request like any other change.
- Updating services or copy: edit the HTML directly; keep the voice
  and brand rules above. One canonical copy of each page — no
  duplicate drafts in the repo.
- Routine care: check inquiry delivery works, review Search Console
  and analytics if connected, refresh featured projects occasionally,
  keep this README current.

## Launch blockers (updated 2026-12-29)

- Owner to supply final high-resolution photography and video, clean of older branding; write precise asset-specific descriptions before launch.
- Gallery/service pages and technical SEO prepared in the current review branch; check real mobile/desktop layouts, canonical hostname and sitemap before launch.
- Private CRM, Apps Script deployment, Turnstile and host are not yet connected; see INQUIRY_DEPLOYMENT.md. Email notifications and manual contact links need end-to-end testing; paid SMS is deferred. Authenticated-domain sender remains optional/pending.
- GitHub Pages is a preview only. Review production host and costs with the owner. Connect domain after approval and preserve custom email records. Complete Google Business Profile and Search Console verification.
