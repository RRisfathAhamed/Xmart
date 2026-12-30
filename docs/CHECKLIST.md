# Xmart implementation and acceptance notes

See [Release guide and current limits](RELEASE.md) for test commands, deployment and recovery.

This workspace is a local implementation. No live payment, email, shipping or messaging providers are connected. The original brief covers a wider production programme. This checklist separates the local features from remaining work.

## Browser checks

* The Next.js webpack production build and TypeScript check passed.
* Brave ran 62 routes at 320, 360, 375, 390, 430, 768, 1024, 1280 and 1440 CSS pixels. All 558 checks passed the page-width assertion. The test checks page overflow and HTTP status. It does not prove touch usability or exercise every state. Admin login is used for the account and staff routes in this sweep.
* Brave screenshots were also inspected for storefront alignment, search, product details, registration, account and tablet layouts. Some product pictures come from small reference thumbnails. Replace those with source-resolution photos for a sharper catalog.
* The separate QA workflow used a 390-pixel Brave viewport. Product upload, goods receipt, transfer, store settings, retail and wholesale registration, guest cart merge, approval, quantity pricing, invoice generation, reporting, import and return workflows passed. The quantity example used 10 × Rs. 1,200 with Rs. 2,000 off.
* Two independent buyer sessions attempted the same last unit. One invoice was issued. Two simultaneous browser sessions using the same admin account attempted to confirm one order. One attempt was rejected. A further QA race used two distinct salespeople, confirmed a single claim and verified that the other salesperson could not continue. A simultaneous web vs POS race remains untested.
* A split POS sale was recorded with a test terminal reference. The A5 tests checked each page subtotal, brought-forward amount and running total. A5 PDF printing produced 1, 2 and 3 pages for 1, 9 and 17 items. Each thermal PDF had one page. Real printer margins, unusually long names, very long receipts, scanner hardware and camera scanning remain unverified.

## Phase coverage

| Phase | Available in this workspace | Remaining for acceptance |
|---|---|---|
| 1. Foundation | Next, TypeScript, Prisma, PostgreSQL, hashed passwords, session cookies, origin check, login attempt limit, customer, sales and admin roles, sales permissions and session revocation | Extended staff lifecycle, distributed throttling, security review, Redis, S3, managed secrets |
| 2. Products | Product editor, barcode, gallery names, six image slots, new products and additive stock imports with preview, errors and duplicate checks | Background jobs, larger files, true progress reporting, nested catalog and variant management, scheduled promotions, editing all metadata |
| 3. Stock | Warehouse balances, row locks, movement log, transfer, adjustment, goods receipt, compatibility groups, low-stock levels, supplier orders, partial receipts, supplier payments, credits, balances, ageing and Excel export | Multi-item purchase orders, weighted costing and full history pagination |
| 4. Customers | Retail registration, wholesale documents, pending status, approval, role-based pricing, quantity discount, customer codes, upgrade on qualifying sales, address book, reward earning, redemption, reversals and per-product dealer prices | Full reversal history, dealer-specific lists and credit terms |
| 5. Shopping | Responsive storefront, search, suggestions, filters, bundles, reviews, wishlist, persistent cart, checkout, pickup, courier and PickMe options, cash, bank slip, COD, credit, percent coupons | Live payment verification, production query plans and full shipping rules. Public listings now use database search, filters, paging and configurable synonyms |
| 6. POS | Customer creation, product and scanner lookup, bill hold, split cash and card reference, stock checks, order approval, drawer, receipts, QR and barcode, A5 and thermal print | Multi-tender ledger, shifts, staff reassignment, terminal controls, offline recovery, complete reconciliation and automated hardware checks |
| 7. Fulfilment | Order states, live revision refreshes, manual tracking, courier label, public warranty lookup, item return, inspection, damaged stock, credit, extended warranty settlements and return deadlines after handover | Bulk labels, automatic settlement and replacement dispatch, fully integrated delivery and notification providers |
| 8. Operations | Sales totals and channel chart, reports and export, finance collections, audit view, basic store settings, branded preloader and reduced-motion CSS | Full reporting suite, policy and theme CMS, staff dashboards, site-wide customization, remaining motion library, accessibility audit |
| 9. Release | Local build, restart script, QA schema, initial migration and browser regression tests | Sustained full-stack concurrency testing, backup and restore verification, deployment pipeline, monitoring, production security and financial audit |

## Motion and presentation

The store supports fly-to-cart, a CSS 3D packaging preview, event-based order stages and a courier handover animation. Read status, actual dispatch and automatic trade upgrades are recorded in the account. The bag icon opens the cart page. The preview drawer remains available after adding to the cart. Both theme preference and reduced motion are supported. No live courier location or animated GPS estimate is simulated.

The isolated scale test used 10,050 products and six concurrent catalog requests. The separate role checks tested trade upgrade eligibility below and at the configured threshold, retained aliases, unchanged credit, role-specific prices, duplicate simulated callbacks, shared stock rollback and cancellation. Staff browser tests included COD shipping labels and customer warranty lookup.

## Before using real data

Keep the local database, uploaded documents and .env private. Configure a real public STORE_URL for scannable invoice URLs. Verify all commercial terms, payment instructions, tax decisions, courier rates, stock substitutions, and product and brand rights. Review account permissions, file validation, session revocation, order idempotency, return accounting and data retention before enabling customer access. No real customer or financial data is needed to run the checks.

