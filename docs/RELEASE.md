# XMART local verification and release guide

## Running the checks

Use the existing localhost build with the shop on port 3017. The browser scripts expect Brave on Windows. Run QA scripts sequentially because each creates a temporary Next server on 3018.

| Command | Checks |
| --- | --- |
| npm.cmd test | Status codes and horizontal overflow on 64 routes, including redirects, at 320, 360, 375, 390, 430, 768, 1024, 1280 and 1440 px |
| node premium.cjs | Light and dark theme persistence, flight animation, distinct line badge, bundle, quantity changes, removal, drawer and cart navigation |
| node shopping.cjs | Mobile keyboard search, filters, sort, zoom, comparison, wishlist, sign-in redirect and BR validation |
| node verify-motion.cjs | Two tabs, reduced motion, docked buy controls and footer |
| pwsh -File qa.ps1 | Separate qa schema. Browser checkout race, role approval, pricing, courier, warranty, returns, imports, POS, A5 and thermal PDF output |
| pwsh -File qa-a5.ps1 | Run after qa.ps1. Uses port 3019 and QA-only invoices. Checks fixed sections, original row order, running totals, dynamic page counts, wrapped text, final-only discounts and thermal printing. PDF samples are written under output/playwright. |
| pwsh -File qa-checkout.ps1 | Run after qa.ps1. Exercises required brand logos, product warranty opt-in and removal, profile image upload and removal, smooth scrolling, address editing, courier fees, tracking URLs, service deactivation, bank setup, post-order slip upload, confirmation, order tiles and stock alerts. |
| pwsh -File qa-ops.ps1 | Run after qa.ps1. Exercises supplier balances, receipts, staff access, physical barcode validation, loyalty and extended claims on the qa schema. It restores the QA settings after the run. |
| pwsh -File qa-account.ps1 | Wholesale customer editing, default address, payments, notification persistence, bulk order and restricted admin access |
| pwsh -File qa-audit.ps1 | Distinct salespeople, threshold boundary with a return fixture, account code, payment callback simulation, compatibility and stock restoration |
| pwsh -File qa-deadline.ps1 | Seed an expired QA PayHere reservation, verify a cancellation with exactly one stock movement and a points reversal, then check the handover reminder and three-day rejection |
| pwsh -File qa-scale.ps1 | Separate catalog_qa schema. 10,050 artificial products with 110 brands, 105 parent labels and 540 subcategory labels. Six concurrent catalog requests over five batches and a 320px shopping flow |

The audit script uses a synthetic return entry to isolate the upgrade calculation. Other return tests submit a customer request and perform staff inspection. The role and payment checks use QA-only users and simulated merchant parameters. Browser tests do not send money, emails, SMS or physical shipments.

## Deployment and recovery

1. Provision a separate PostgreSQL database and an encrypted persistent upload volume. Use a dedicated database account. Preserve the existing codes sequence and its current value. Never seed production with QA data. Run migrations against a new database first. Baseline a database created with db push before applying migrations.
2. Back up the production schema using pg_dump in custom format and include the customer code sequence. Snapshot the matching private uploads separately. Exclude test schemas and test artifacts. Keep credentials and backups outside the web root. Encrypt offsite copies with restricted access and keep a retention schedule.
3. Restore into a new, empty isolated database with pg_restore and restore uploads to a staging volume. Check customer codes and aliases, invoice totals, shipping references, file access, warehouse balances and movement counts before switching traffic. Keep the original database intact for rollback. A production restore has not been rehearsed.
4. Install locked dependencies with npm ci, generate Prisma client, build and run a long-lived Node process behind HTTPS. Configure the public store URL and secret environment through the deployment platform. Do not expose PostgreSQL, the private volume, logs or the local preview ports. Keep streaming enabled for /live. Monitor deadline polling, database connections, failed callbacks, pending payments and inventory reconciliation.
5. Verify real merchant onboarding, signed callbacks, late payments, expiry and retry, email and SMS delivery, printer sizes and camera permission on actual hardware before enabling sales. Test the release with a staging merchant account and revert to the previous build if the smoke tests fail. Run external authorization, privacy and operational reviews before public access.

## Known boundaries

The local run does not validate production throughput or external providers. Store listing queries and the movement ledger support database paging. The admin, POS, account history and bulk tools still load some full collections. Nested categories use slash-delimited paths and do not yet have an independent tree editor. Search synonyms are configurable. The fallback handles a single character substitution on a limited set of terms. The 15-minute reservation applies to PayHere. A separate deferred card-payment mode is unavailable. Expiry polling requires a running server. The three-day bank-transfer flag is for staff action. Dispatch notices appear inside XMART. Delivery progress follows recorded order events without GPS. The post-checkout animation illustrates the packaging, while staff status determines the actual warehouse timeline.

Remaining work includes multi-line purchase orders, weighted inventory costing, dealer-specific price lists, promotion schedules, a full content editor, background bulk jobs, bulk courier sticker printing and optional motion including 360° product sequences. See [Operations](OPERATIONS.md) for the implemented accounting, role and reward rules. The current QA suite does not cover every configuration, permission or physical device. A local 30-request catalog batch at concurrency six showed a 95th-percentile time of 174 ms. The 320px listing, search and cart checks passed in the same run. These small samples are not production capacity estimates.

