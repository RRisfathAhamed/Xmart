# XMART operations

The local store runs at http://127.0.0.1:3017. Sign in through /admin/login for management or /pos for a staff terminal. Use /login for all customer types.

## Suppliers

Open /admin/suppliers and enter the supplier's opening payable and payment terms in days. Use a separate purchase order reference for each product and warehouse. Receiving part of a purchase keeps the balance open. Each receipt adds inventory and a payable at the purchase order unit cost. Closing an order releases only the unreceived quantity from the open order list.

Record a payment with its method and reference. Record a supplier credit with its reason. Neither action moves stock. Credits and payments offset the opening amount, then the oldest receipts. An undated opening amount stays separate from overdue invoices. Use the supplier statement and all-supplier ageing exports to reconcile. References must be unique per supplier and transaction type. Do not enter the same receipt again in Purchases.

## Loyalty and warranty

In /admin/settings, set LKR spent per point, LKR per redeemed point, and the maximum percentage redeemable. Earning and redemption default to zero until configured. A non-credit sale earns whole points for net merchandise once paid and delivered. Delivery and packing earn no points. Redemption requires a positive remaining order value and respects minimum selling prices. Cancellation restores redeemed points. Accepted monetary returns adjust points in proportion to the merchandise returned. If awarded points have already been spent, the adjustment can leave a negative balance.

Set default warranty days and the extended deduction percentage in settings. Edit a product to assign its standard warranty days and extra days. Any extra days assigned by the administrator are included with the product, up to 90 days. Enable “Offer a 3-month warranty extension” in the product editor only for eligible products. It defaults to off, including on existing items. Only customers buying an enabled product can select an additional three calendar months for a 30% surcharge on that SKU. The option covers all units on the cart line. An included extension and a purchased extension never stack. The surcharge is distinct from the extended claim deduction. The order records the coverage and deduction in effect at purchase. The default deduction is 30% during the extended period. Use /warranty for a public lookup. Customers use the Warranty option in /account/returns for a covered fault. Record handover to start the three-day tracking deadline. The local application must be running for deadline processing.

## Sales access and fulfilment

In /admin/staff, choose the allowed sales workspaces and actions. Saving a permission change ends the employee's active sessions. Cancellation and tracking require order management. Existing sales accounts without custom permissions keep their original workspaces. Collections require an explicit grant.

During Picking, use the scanner or type the barcode of the actual physical item. A compatible substitute must match the pick list. Once scanning begins, all units must be scanned before packing. Manual packing remains available for orders where no scan has started. Save the tracking number before courier handover. The checkout packing animation is a preview. The account timeline, courier handover and dispatch notification follow recorded events.

## Checkout and notifications

Manage receiving accounts at /admin/settings under Bank transfer accounts. Only enter accounts that customers should be able to see at checkout. An optional logo must be an image under 2 MB. Removing an account prevents future selections. Existing orders retain their original account details. Where no account is configured, checkout displays the store phone number for deposit instructions.

Customers who choose bank transfer upload a PDF or image up to 5 MB on the invoice or inside My Orders after placing the order. Staff must review the slip before confirming. Courier selection records the service used for fulfilment and printing. It does not book a pickup with the courier.

The header cart goes to the cart page. Quick cart view is available from that page and the mobile menu. Alerts include order activity and stock changes for saved products. Availability transitions are remembered in the current browser per account. Smooth scrolling can be toggled in the footer and respects reduced-motion preferences.

## Local verification

See [Release guide](RELEASE.md) for commands and production limits. Test transactions use separate schemas. No live payments or courier calls are required for these tests.

## Courier branding

The courier picker uses local WebP copies of the public marks for [Domex](https://www.domex.lk/), [Prompt Xpress](https://promptxpress.lk/), [Koombiyo](https://koombiyodelivery.lk/) and [Fardar Express Domestic](https://www.fdedomestic.com/). Use /admin/couriers to register or edit a carrier, upload its logo, set the delivery charge and toggle availability. Legacy services inherit the default delivery rate until edited. Packing stays separate. A tracking URL must use HTTPS. Include {tracking} where the parcel number belongs. My Orders shows the link after staff save tracking. The order retains the rate, logo and link set at purchase.

Register brands at /admin/brands before adding products manually or by spreadsheet. New brands require a logo. Existing products retain their brand. Customers can change or remove their photo at /account/edit. Use JPEG, PNG, WebP or AVIF files up to 2 MB for photos and logos.

