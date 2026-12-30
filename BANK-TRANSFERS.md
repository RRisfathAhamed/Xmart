# Bank transfers

Install the app dependencies, then run `npm ci --prefix private/slip-reader`. The server needs Node, write access to its private file directory, and the root slip-reader.cjs script. Set XMART_OCR_ROOT to the absolute reader package directory when running from a different working directory. The reader uses bundled English OCR and checks page one of PDFs.

Customers upload one receipt at a time from their bank transfer invoice. Staff with orders and slips permissions can submit on their behalf. Under Orders, expand Bank transfers and inspect Pending and Unmatched accounts. Open the original and check the actual bank credit before approving. OCR extracts candidate fields and cannot verify receipt authenticity. Identical file bytes are blocked after submission. Re-encoded images can bypass duplicate detection.

Admin can select invoices for an exact deposit. Default allocation is oldest first. The order linked to an upload need not be the first cleared. The journal and allocation records are linked by proof ID. RecordEntry wallet.credit and allocation amounts are integer cents, positive for credit and negative for prior shortfall. Bank balance due equals unpaid bank invoices minus wallet credit. Separate credit sales stay on the existing customer balance. Bank credits are applied to bank transfer checkout. The short-payment allowance is for a single fresh bank invoice only. Earlier pending invoices without the fresh flag require full payment.

Use `node --experimental-strip-types private/shared-review/allocation-tests.cjs` to run the allocation examples under Node 22. No database is needed for that test. Never use real slips in the shared review site.

