# DomisLink Travel

Existing public entry point: https://travel.domislink.com/ (Cloudflare Pages project `domislink-www`).

The static PWA links to the existing flight platform at https://airticket.domislink.com/ and OneLink at https://domislink.com/. No booking, payments, customer records or supplier calls occur on this landing page.

## Verification

Run `node --test tests/travel.test.cjs` (Node 22+). Serve the root over localhost for mobile/browser testing. Only the local public shell is eligible for offline fallback; live flight availability and booking depend on the separate online application.

## Release

The existing Cloudflare Pages project is the deployment target; existing Cloudflare Git deployment settings must be verified before production publication. The legacy GitHub Pages workflow is validation-only to avoid a competing host/domain publication. No DNS, tokens, account configuration or private backend are changed. The pre-existing CNAME file is retained until its separate historical GitHub Pages configuration can be reviewed.

## Travel readiness checklist

The Travel landing includes a fixed 12-item personal planning checklist, with progress, local checkmarks, explicit reset and a text download. No personal information, travel dates, documents, booking, fares, payment, provider calls or cloud records are collected by the checklist. The PWA shell caches only the public static files and offers offline access after a successful online visit. Completion is not an official travel or eligibility assessment.
