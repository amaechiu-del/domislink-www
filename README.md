# DomisLink Travel

Existing public entry point: https://travel.domislink.com/ (Cloudflare Pages project `domislink-www`).

The static PWA links to the existing flight enquiry planner at https://airticket.domislink.com/ and OneLink at https://domislink.com/. No booking, payments, customer records or supplier calls occur on this landing page.

## Verification

Run `node --test tests/travel.test.cjs` (Node 22+). Serve the root over localhost for mobile/browser testing. Only the local public shell is eligible for offline fallback; AirTicket prepares and compares enquiry drafts, not live fare search, payment, booking or ticket issuance.

## Release

The existing Cloudflare Pages project is the deployment target; existing Cloudflare Git deployment settings must be verified before production publication. The legacy GitHub Pages workflow is validation-only to avoid a competing host/domain publication. No DNS, tokens, account configuration or private backend are changed. The pre-existing CNAME file is retained until its separate historical GitHub Pages configuration can be reviewed.

## Travel readiness checklist

The Travel landing includes a fixed 12-item personal planning checklist, with progress, local checkmarks, explicit reset and a text download. No personal information, travel dates, documents, booking, fares, payment, provider calls or cloud records are collected by the checklist. The PWA shell caches only the public static files and offers offline access after a successful online visit. Completion is not an official travel or eligibility assessment.

### Travel readiness checklist languages

The existing checklist offers English, French and Spanish for its controls, 12 fixed task labels, status and explicit text download. The surrounding Travel page remains English; no travel advice, eligibility, bookings or external messaging is added. The existing `domislink-travel-checklist-v1` schema and IDs are unchanged; only the local preference key `domislink-travel-checklist-locale-v1` is added. The exact shared Registry SDK locale files from 62a2e11b03c16a0d5940e632c856935385c83c75 are pinned by tests. The v7 public-only shell caches the locale files and the exact versioned planner URL. A canonical edge retained the previous unversioned planner for up to four hours; this narrow versioned URL prevents mixed versions without changing Cloudflare settings or allowing arbitrary query caching. Old cached markup or missing locale modules keeps the English checklist working. Tests cover mobile layout, persisted progress, French/Spanish controls, offline localized download and mixed-shell fallback.

### Public service labels

The four AirTicket links describe the existing enquiry-only planner. Planned or access-limited services are identified without claiming certification, escrow, live payments or continuous support. The offline shell version is incremented for the public copy change without touching checklist storage.
