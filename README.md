# Xmart.lk

The local build uses Node 22, Next.js, React, TypeScript, Tailwind CSS, Prisma and PostgreSQL 17. Everything binds to the loopback interface. No store data has been published.

## Local preview

Open [Xmart](http://127.0.0.1:3017). After a reboot run `./start-local.ps1` from PowerShell in this directory. The existing cluster is in `private/db` and listens on port 55491. The web app uses 3017. To develop, stop the local Next process first, then run `npm.cmd run dev`. Run `npm.cmd run build` before restarting in production mode.

* [Customer sign-in](http://127.0.0.1:3017/login) accepts email or mobile. Create a retail account or [apply for wholesale](http://127.0.0.1:3017/wholesale/register).
* [Admin](http://127.0.0.1:3017/admin/login) uses `admin@xmart.local` and the generated ADMIN_PASSWORD in the private .env file. The seed uses that value only on initial creation.
* Use Staff to add a sales login. [POS](http://127.0.0.1:3017/pos) accepts the sales login or the administrator. Use separate browser profiles for staff and customers.
* Store configuration is under Admin → Settings. Reference artwork, sample product data, compatible display grouping, shipping services, contact details, pricing, warranty and policies are for evaluation. Verify them before any real sale. Use test documents only.

## Checks

Run `npm.cmd test` with the preview running. It uses the installed Brave executable with a fresh temporary profile. Screenshots are written under output/playwright. Run `pwsh -File qa.ps1` for browser tests that write data. They use a separate PostgreSQL schema named qa, a second local process on 3018, and project-local file storage. This test suite creates new test entries each time, consumes fixture stock and leaves records available for debugging. Do not run it on a live store.

## Fresh development environment

Use Node 22.19+, PostgreSQL and an empty database. Create a private .env with DATABASE_URL, a random ADMIN_PASSWORD of at least 16 characters and optionally STORE_URL. Create the private directory for uploads. Run `npm ci`, `npx prisma generate`, `npx prisma migrate deploy`, `npm run seed`, `npm run build`, then `npm start`. The seed contains sample inventory. The current workspace was provisioned using Prisma db push. Do not replay the initial migration on the populated local schema. Reference artwork is already included in public. Running assets.cjs again requires the original Windows reference paths.

## Design and data

The catch-all page loads the current account, role-filtered products, inventory and route data. Store components live in app/store.tsx with shared styles in app/style.css. Server actions handle writes, inventory locks and authorization in app/action.ts. The live endpoint sends revision changes through server-sent events. app/file checks access to private documents. prisma/schema.prisma describes the data model.

```mermaid
erDiagram
 Customer ||--o{ Session : authenticates
 Customer ||--o{ Sale : places
 Customer ||--o{ Review : writes
 Product ||--o{ Review : receives
 Product ||--o{ Stock : stocked
 Stock ||..o{ Movement : changes
 Customer ||..o{ RecordEntry : acts
 Sale ||..o{ RecordEntry : tracked
```

Solid links are database relations. Dotted links are application-level references. Sale lines and invoice details are JSON snapshots. RecordEntry holds settings, business events and supporting records. Store timestamps are displayed in Asia/Colombo. Money columns use PostgreSQL decimal, with integer cents used for checkout totals.

See [scope and test notes](docs/CHECKLIST.md) before planning a rollout.

## Storefront redesign

The shared visual system uses app/design.css, app/premium.css and app/motion.css. Parcel and cart motion lives in app/motion.tsx. Light is the default. The sun or moon button stores a browser-local theme preference. Run npm test against the preview on port 3017 for the 60-route width sweep. Run node shopping.cjs for mobile search, comparison, gallery, saved items and file preview checks. After qa.ps1 creates the isolated fixtures, run pwsh -File qa-account.ps1 to exercise a QA wholesale account. Use a separate temporary browser profile for manual tests.

### Optional integrations

Keep provider settings on the server in a private environment file. Restart the app after configuration. No real merchant, messaging or social media accounts were connected during local checks.

| Settings | Purpose |
|---|---|
| PAYHERE_ID, PAYHERE_SECRET, STORE_URL | Hosted PayHere card checkout in LKR. STORE_URL must be the public HTTPS origin without a trailing slash. The callback is /payhere. The default is sandbox. |
| PAYHERE_LIVE | Set to true only after merchant onboarding and full sandbox validation. |
| EMAIL_WEBHOOK, SMS_WEBHOOK, VERIFICATION_TOKEN | Trusted HTTPS adapters for email recovery, verification, email second factor and mobile codes. Each adapter accepts a JSON POST with destination, purpose, code and expiresInMinutes, using a bearer token. Protect these endpoints and avoid logging verification codes. |
| WHATSAPP_URL, INSTAGRAM_URL, FACEBOOK_URL | Verified brand HTTPS profiles or WhatsApp chat URL. Links appear only when configured. |

Card callbacks verify the signature, currency, amount and order before recording payment. A browser redirect alone does not record payment. The long-running Node server polls every 30 seconds for unpaid PayHere orders with a recorded 15-minute reservation deadline. The expiry transaction cancels only pending unpaid orders and returns their physical picks to stock. Late payments require staff reconciliation. Bank transfers remain pending for manual review, with an in-app reminder after two days and an overdue flag after three. Test decline, cancellation, duplicate callbacks and late confirmations before release. The POS terminal option records a transaction reference only.

Social login is unavailable without a configured identity provider. No reward balance, sale price, product video or customer testimonial was fabricated. The site displays existing product offers, customer reviews and eligible sales. Best sellers and reviews depend on available records. Variant links use matching product family names and recorded colours or capacities. The current catalog has no explicit variant family table or video source. The notifications screen is an in-app summary. A messaging adapter for verification does not deliver marketing campaigns. Verify the store policies, contact details, shipping estimates and photos before publishing.

## Storefront interaction checks

With the production preview running on 127.0.0.1 port 3017, run `npm.cmd test` for the nine-width route sweep. It checks HTTP responses and page width, including redirects. It does not establish visual correctness of every state. Run `node premium.cjs`, `node shopping.cjs` and `node verify-motion.cjs` for the drawer, badge, notification, search, gallery, upload, motion and cross-tab flows. The browser scripts use the installed Windows Brave browser. Run `pwsh -File qa.ps1` followed by `pwsh -File qa-account.ps1` for the separate local QA schema.

Cart persistence uses browser storage scoped by guest, signed-in user ID or POS operator. Each product ID represents a sellable line, including variants with separate IDs. Quantities change independently of the line count. Guest lines merge on sign-in. Browser storage does not provide cross-device cart recovery.

Wholesale applications collect the business and address, contact, BR document and product interests, then security and consent. Existing retail users confirm their contact and review the application without creating a second account. The certificate stays in the open form until submission. Reloading discards unsent entries.

The header and mobile cart links open /cart. Preview bag in the add confirmation opens a quick drawer. The bell uses recent order updates, payment and tracking records, account status and catalog entries. Order times reflect the latest record update. Read and dismissed IDs persist in account preferences or guest browser storage. Clearing the list does not delete orders.

## Invoice numbers and 80 mm printing

Web and POS sales share one transactional counter in `RecordEntry` under `sequence:invoice`. The first new number on a fresh installation is `INV0000001`. Preserve the counter when restoring the sales database. Older invoices keep their numbers and warranty URLs.

Open an invoice, choose **80mm**, then print at actual size with browser headers and footers disabled. The receipt length follows the rendered items. Set the public shop URL before issuing receipts so customers can scan warranty links from their phones. The [branch directory](http://127.0.0.1:3017/stores) and thermal receipts share the same three map links.

Run `./qa.ps1` to check concurrent purchases, returns, serial numbers and receipt pagination in the isolated QA schema. Run `./qa-limit.ps1` after seeding QA to check POS quantity limits and a restored overstock bill. Run `node check-opening.cjs` and `node visual-check.cjs` against port 3017 for motion and contrast checks.

