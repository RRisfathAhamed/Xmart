# XMART admin workspace

Use [Administration](http://127.0.0.1:3017/admin) locally. Ctrl+K opens workspace search. The main menu shows modules permitted for the current user. On mobile, swipe the section tabs horizontally. The POS and the store retain their own navigation.

## Products and images

1. Under Products, use Add product or open a product by its name. Register the brand and logo first.
2. Add photos from Choose from gallery, the file browser or drag and drop. You can mix existing images with new ones. Product images are limited to six files of 2 MB each.
3. The star moves a photo to the first position. Use drag and drop or the left and right arrows for the other positions. Removing a thumbnail changes the selection for this product. Changes take effect on Save product.
4. Saving a changed image sequence assigns CODE_001 through CODE_006 in display order. Gallery selections reuse their file URLs. Replacing a slot in the original product later does not replace the copied selection. When creating a product with preloaded gallery images, include all its unlinked photos in the selection.
5. Use Inventory to receive or adjust stock. The product form does not overwrite warehouse quantities. Bulk publish, hide and feature controls apply to the selected product codes. Use Clear before changing filters to start a different selection.
6. In Categories, use an existing name to manage display order, parent, image and visibility in category tiles. Hiding a category does not deactivate its products. Product visibility is controlled separately.

## Payments and delivery

- [Bank accounts](http://127.0.0.1:3017/admin/settings#banks) supports account holder, account number including leading zeros, bank name, optional branch and logo. Enter verified business details here before accepting transfers. If there are no accounts, checkout displays the store contact instructions.
- Selecting Bank Transfer shows account choices. Online buyers submit their slip after placing the order. The sales terminal captures the slip at billing. An account selected at checkout is saved on that order.
- In [Settings](http://127.0.0.1:3017/admin/settings#methods), choose website and terminal methods independently. Set cash instructions and delivery options. Save settings below General settings. PayHere requires an active gateway configuration and credit requires an eligible account with sufficient credit.
- [Shipping & delivery](http://127.0.0.1:3017/admin/couriers) manages logos, individual rates, HTTPS tracking URLs and courier availability. The packing charge is separate. Pickup, courier and PickMe availability is shared by web and POS.
- Payments uses order records. Paid order values are gross order amounts. They are not settlement, net profit or tax statements. Select a linked order as administrator to read status history and add private notes.

## Content and communication

- In Website CMS, select a section, edit and preview it. Draft keeps the last published version live. Publish replaces it. Unpublish restores the default or removes the custom post. Use a unique blog key such as blog-buying-guide. Published posts are listed at /blog.
- Navigation uses one label and local path per line separated by a vertical bar. Publishing replaces the standard menu. Unpublish to restore it. For homepage sections, edit the four title lines in their existing order. A dash hides a section.
- Marketing controls one homepage promotion. Publishing does not send messages. Export subscribers to a configured mailing service separately.
- Reviews supports hiding, approving and replying to feedback. New and edited reviews follow the existing immediate publication policy until moderated.
- Notifications shows operational queues and controls the in-app dispatch wording. Courier details and tracking are appended automatically.

## Staff and reports

Only administrators can create roles and manage staff. Choose a permission template, review the selected grants, save the role, then assign it to an employee. Template choices are starting points, not automatically provisioned accounts. The built-in administrator retains full access. Staff need website order access before enabling slip upload, tracking or cancellation.

Report tables support filtering, sorting and spreadsheet export. CSV and Print / PDF use the filtered data, including rows beyond the current page. Use the browser print dialog to save a PDF.

## Business controls

- **Variant stock** uses individual product codes and barcodes. Set the same variant group on related products and give each a unique variation label. Each SKU uses the existing warehouse ledger, reservation, cancellation, POS and return paths. Shared compatibility pools must be left empty for these items.
- **Tax rules** are opt-in. Choose an added or included percentage, then assign the matching class to products. An existing class string will match a newly activated rule with that name, ignoring case. Check assignments before activation. Calculations allocate coupon discounts to eligible lines and points across remaining line values, then round tax per line in cents. Packing and shipping are excluded. The invoice report shows original billed tax and status. Returns store the associated tax adjustment separately.
- **Shipping zones** override one courier name or PickMe in one district. A zero rate means free delivery. Disable a rate to use the normal charge. Review overrides if a service is renamed. District is selected at checkout, with no external address verification.
- **Reconciliation** accepts one full settlement for a paid invoice, using a unique statement reference and exact amount. Reverse a match with a reason. CSV imports require a plain UTF-8 header `invoice,reference,amount`, up to 500 unquoted rows with decimal amounts and no thousands separators. Review results after import. The matching tool never marks orders paid. Reconcile split tenders, partial settlements, fees and external refunds separately.
- **Email campaigns** use subscribed addresses excluding opt-outs and disabled accounts. Abandoned carts are signed-in subscriber carts last changed 24 hours to 30 days ago. Save drafts before sending. Set the sender, store URL, endpoint and bearer token under Automation. Existing environment settings remain a fallback. The webhook receives POST JSON with to, subject and text, a bearer token and Idempotency-Key. The provider must deduplicate retries. Each confirmation attempts up to ten messages. Accepted means the provider returned 2xx. Delivery, opens and bounces require provider reporting. Unsubscribe links open a confirmation page.
- **Backups** are administrator-only. Install PostgreSQL client tools and set PG_BIN if needed. Create and verify manually in the dashboard or use `node --env-file=.env backup.cjs create` and `node --env-file=.env backup.cjs verify ARCHIVE_ID`. Each local archive in private/backups/SCHEMA includes a PostgreSQL schema dump, shared upload files across schemas, and a SHA-256 manifest. Keep it access-restricted. Store an encrypted copy off-machine and retain the application, static assets and configuration separately. Enable the daily schedule under Automation. Use a quiet period to avoid uploads changing during capture.
- **Recovery drill** uses `node --env-file=.env backup.cjs restore ARCHIVE_ID`. The CLI verifies integrity, creates a fresh xmart_recovery database, restores the dump and queries Product and Sale. Inspect the result in isolation. Copy the archived uploads into an isolated app copy’s private directory and validate orders and documents before any deliberate switch. The CLI leaves the running site and live uploads untouched.

## Remaining boundaries

- The administrative product list filters the loaded catalogue. The media library paginates on the server. Many other admin screens use client-side filtering or existing limited history and should be load-tested before a large production release.
- Bank-specific adapters, multichannel automation, SMS delivery, remote courier booking, automatic refund settlement, scheduled CMS publishing and statutory accounting exports require separate integrations.
- The Brave checks cover representative workflows and route layouts. They do not certify every possible role and action combination. Integration testing with live providers remains outstanding.

## Enterprise rollout

Keep posting off during setup. Back up first. Check physical counts, agreed unit costs and outstanding balances, finish in-flight sales, reconcile cash, and review approval permissions with the business owner. Opening takes a database snapshot of current stock at catalogue cost and of customer and supplier balances. Review any negative or zero cost entries first. Opening posts the net difference to Opening equity. No earlier profit, purchase dates or bank balances are estimated. Enter reviewed opening cash and bank balances separately against Opening using distinct voucher references.

Under Accounting, choose FIFO or weighted average, review the dead-stock interval, then select Open books and save once. Costing is fixed from this point. A change needs a controlled migration. Each warehouse maintains its own cost layers. Adjustments, transfers, reservations, releases, returns and receipts update quantities in the existing transaction. Stock ledger rows carry unit cost and post-movement value. Reservations reduce available units immediately. The Reserved asset clears on delivery or cancellation. Receipt of payment before delivery posts an advance. Revenue and cost of goods sold post on delivery. Delivery charges and packing are part of sales. COD currently uses Bank at delivery, so reconcile courier settlements separately. Gross by item is delivered merchandise before returns. Cash flow shows movements rather than classified statutory reporting. Sales and receivables show operational records including those predating opening. Financial reports cover posted journals.

Use Suppliers to receive an approved order. A receipt debits Inventory and credits Payables. Matching an invoice documents the receipt without a second liability. Purchase returns are limited by remaining receipt units and outstanding balance. Cash payment reduces payables. A supplier credit without a physical return offsets Variance. Collections reduce the customer balance. Payment and receipt vouchers use the appropriate cash or bank side. Correct a manual voucher by reversal. Use the originating operation for stock and control accounts. Financial statements and opening values require review before business use.

Enable approvals only after assigning a separate reviewer. New coupon requests, adjustments and purchase requisitions go to Approvals. An approved requisition issues a PO. Authorized returns require the operator to submit the same resolution and condition again after approval to finalize inspection. A registered identifier is linked manually to the invoice and warehouse before dispatch. The register does not automatically select lots, transfer serials or enforce shelf life during general checkout. Delivery notes link to an invoice. Quotations are single-item records and do not reserve stock.

## Automation

Only administrators can edit connections and schedules. In Automation use trusted public HTTPS endpoints on the default port without query strings. Save a new token with any endpoint change. Tokens are encrypted with a local key at private/automation.key. Secure that key separately from backups. Recover it or re-enter tokens before starting a restored environment. Disable outbound access in recovery drills. Database backups include automation settings. Do not run two restored servers against production providers.

The built-in scheduler checks every 30 seconds while the application server runs. It uses database job leases and Colombo local time. A daily local backup runs after the selected time, once per successful day. Review run history. There is no automatic deletion or off-site replication. Keep free space available.

Email accepts HTTPS POST JSON containing from, to, subject and text. Set a bearer token. Require provider-side deduplication by Idempotency-Key. Order messages process up to 20 new status events per pass, starting at activation. Marketing delivery only continues campaigns already confirmed by an operator. Failed deliveries require monitoring. A 2xx response indicates provider acceptance only.

The bank connector reads HTTPS GET with a bearer token. Return a JSON array of up to 500 settled credits with invoice, reference and amount in LKR. Provide one positive two-decimal amount per invoice. A bank-specific adapter must validate and normalize the feed, handle pagination, and remove pending transactions, fees and debits. Only active, fully paid Bank Transfer, Card terminal and PayHere invoices qualify. Existing recorded references must agree. An automatic match never confirms a payment. Review exceptions and reversals manually under Reconciliation. Run history and flags are limited to the most recent 150 automation records.

