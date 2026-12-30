"use client";
import { useState } from "react";
import {
  BookOpen,
  Boxes,
  ClipboardCheck,
  ScanBarcode,
  FileText,
  Timer,
  Truck,
  ChevronDown,
} from "lucide-react";
const sections: any = {
  accounts: [
    BookOpen,
    "Financial records",
    "Amounts in LKR. Revenue is recognized on delivery. Advance payments remain liabilities until delivery.",
  ],
  valuation: [
    Boxes,
    "Inventory carrying value",
    "Follow physical stock by SKU and warehouse. Opening quantities have no inferred age.",
  ],
  procurement: [
    Truck,
    "Purchasing",
    "Request approval, match invoices to goods received and return items against a receipt.",
  ],
  traceability: [
    ScanBarcode,
    "Item traceability",
    "Register identifiers against physical stock, then link them to an invoice at dispatch.",
  ],
  documents: [
    FileText,
    "Commercial documents",
    "Record single-item quotations and prepare delivery notes against existing sales.",
  ],
  approvals: [
    ClipboardCheck,
    "Review queue",
    "A second authorized person must approve each request. Decisions are recorded permanently.",
  ],
  automation: [
    Timer,
    "Scheduled operations",
    "Colombo time · Tasks run while the server is online. Provider tokens stay on the server.",
  ],
};
const day = (d: any) =>
  new Date(+new Date(d) + 19800000).toISOString().slice(0, 10);
const time = (d: any) =>
  new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Colombo" });
const money = (n: number) =>
  "Rs. " +
  (n / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export default function Enterprise({ shop, page, Field, Form, Report }: any) {
  const { erp, bookPolicy: p, automation: s, products, user } = shop;
  const { entries, chart, people } = erp;
  const [Icon, title, subtitle] = sections[page];
  const [tab, set] = useState(""),
    [from, start] = useState(""),
    [until, end] = useState("");
  const rows = (kind: string) => entries.filter((e: any) => e.kind === kind);
  const block = (label: string, content: any, open = false) => (
    <details key={label} className="workPanel" open={open}>
      <summary>
        {label}
        <ChevronDown size={17} />
      </summary>
      {content}
    </details>
  );
  const field = (
    name: string,
    label: string,
    options?: any[],
    value?: any,
    optional = false,
  ) => <Field {...{ name, label, options, value, optional }} />;
  const toggle = (name: string, label: string, checked = false) => (
    <label className="editSwitch">
      <input type="checkbox" name={name} defaultChecked={checked} />
      {label}
    </label>
  );
  const doc = field("reference", "Reference"),
    note = field("note", "Remarks"),
    qty = <Field name="qty" label="Quantity" type="number" min="1" value={1} />,
    amt = (
      <Field
        name="amount"
        type="number"
        label="Amount (Rs.)"
        step=".01"
        min=".01"
      />
    ),
    item = field("product", "Product", products),
    wh = field("warehouse", "Warehouse", undefined, "Colombo");
  const report = (reports: any) => {
    const key = Object.hasOwn(reports, tab) ? tab : Object.keys(reports)[0];
    return (
      <section className="bookReports">
        <div className="bookNav">
          {Object.keys(reports).map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={key === k}
              onClick={() => set(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <Report key={key} rows={reports[key]} />
      </section>
    );
  };
  const range = (
    <div className="bookRange">
      <label>
        From
        <input
          type="date"
          value={from}
          onChange={(e) => start(e.target.value)}
        />
      </label>
      <label>
        Through
        <input
          type="date"
          value={until}
          onChange={(e) => end(e.target.value)}
        />
      </label>
    </div>
  );
  const inRange = (e: any) =>
    (!from || day(e.created) >= from) && (!until || day(e.created) <= until);
  const stats = (data: any) => (
    <div className="bookStats">
      {Object.entries(data).map(([k, v]: any) => (
        <div key={k}>
          <small>{k}</small>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
  const ledger = rows("journal");
  const accounts = {
    ...chart,
    ...Object.fromEntries(
      rows("account").map((e: any) => [e.x.name, e.x.type]),
    ),
  };
  const periods = ledger.filter(inRange);
  const lines = periods.flatMap((r: any) =>
    r.x.lines.map(([k, v]: any) => ({
      Date: time(r.created),
      Reference: r.x.ref,
      Account: k,
      Debit: Math.max(v, 0) / 100,
      Credit: Math.max(-v, 0) / 100,
      Description: r.x.description,
      Party: r.x.party,
      User: r.actor,
    })),
  );
  const trial = (items: any[]) =>
    Object.entries(accounts).map(([Account, Type]) => {
      const net = items.reduce(
        (n, r) => n + (r.x.lines.find(([k]: any) => k === Account)?.[1] || 0),
        0,
      );
      return {
        Account,
        Type,
        Debit: Math.max(net, 0) / 100,
        Credit: Math.max(-net, 0) / 100,
      };
    });
  const balance = trial(
    ledger.filter((e: any) => !until || day(e.created) <= until),
  );
  const pnl = trial(periods).filter((r) =>
    ["Income", "Expense"].includes(String(r.Type)),
  );
  const income = (data: any[]) =>
    Math.round(
      data
        .filter((r) => ["Income", "Expense"].includes(r.Type))
        .reduce((n, r) => n + r.Credit - r.Debit, 0) * 100,
    );
  const sum = (k: string) =>
    lines.reduce((n: number, l: any) => n + Math.round(l[k] * 100), 0);
  const ctl = Object.keys(accounts).filter(
    (k) =>
      ![
        "Inventory",
        "Payables",
        "Receivables",
        "Advances",
        "Reserved",
      ].includes(k),
  );
  const pools = rows("costPool").map((r: any) => r.x);
  const movements = new Map(
    entries
      .filter((e: any) => e.kind === "enrolled")
      .flatMap((e: any) => e.x.movements.map((m: any) => [m, e.x.invoice])),
  );
  const age = (at: string) =>
    at ? Math.floor((Date.now() - Date.parse(at)) / 86400000) : "Unknown";
  function aggregate(field: string) {
    const out = new Map<string, any>();
    for (const row of pools) {
      const label = row[field];
      const acc = out.get(label) || { [field]: label, Units: 0, Value: 0 };
      acc.Units += row.qty;
      acc.Value += row.balance;
      out.set(label, acc);
    }
    return [...out.values()].map((x) => ({ ...x, Value: x.Value / 100 }));
  }
  const daily = new Map<string, any>();
  for (const sale of erp.sales.filter(inRange)) {
    if (sale.status === "Cancelled") continue;
    const date = day(sale.created),
      r = daily.get(date) || { Date: date, Orders: 0, Paid: 0, Unpaid: 0 };
    r.Orders++;
    r[sale.paid ? "Paid" : "Unpaid"] += Math.round(+sale.total * 100);
    daily.set(date, r);
  }
  const suppliers = rows("supplier").map((e: any) => ({
    id: e.id,
    name: e.x.name,
  }));
  const decisions = new Map(rows("decision").map((e: any) => [e.x.entry, e]));
  const pending = entries.filter(
    (r: any) => r.kind !== "decision" && !decisions.has(r.id),
  );
  const type = (r: any) =>
    (
      ({
        requestPO: "Purchase",
        adjustRequest: "Adjustment",
        discountRequest: "Discount",
        refundRequest: "Return",
      }) as any
    )[r.kind];
  const setting =
    user.role === "Admin" &&
    block(
      "Costing and approval settings",
      <Form kind="bookSettings" submit="Save accounting settings">
        {field(
          "costing",
          "Cost method",
          p.enabled ? [p.costing] : ["Weighted average", "FIFO"],
          p.costing || "Weighted average",
        )}
        <Field
          name="days"
          label="Dead stock threshold (days)"
          type="number"
          min={1}
          value={p.days || 90}
        />
        {toggle(
          "approvals",
          "Require approval for POs, adjustments, new coupons and refunds",
          p.approvals,
        )}
        {!p.enabled &&
          toggle("enable", "Open books at current carrying values")}
        <p className="wide">
          Opening locks the cost method and creates a permanent opening journal
          for inventory and customer and supplier balances. Reconcile
          outstanding orders and review product costs before enabling. Existing
          invoices remain outside automatic postings.
        </p>
      </Form>,
    );
  return (
    <div className="controlDesk books">
      <section className="controlHero">
        <span>
          <Icon size={25} />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
      </section>
      {page === "automation" && (
        <>
          {block(
            "Schedules and connections",
            <Form kind="automate" submit="Save automation">
              <h3 className="wide">Database and uploads</h3>
              {toggle("daily", "Daily verified backup", s.daily)}
              <Field
                name="time"
                type="time"
                label="Backup time"
                value={s.time}
              />
              <h3 className="wide">Email delivery</h3>
              {field("site", "HTTPS storefront", undefined, s.site, true)}
              {field("sender", "Sender address", undefined, s.sender, true)}
              {field("mail", "HTTPS email endpoint", undefined, s.mail, true)}
              <Field
                type="password"
                autoComplete="new-password"
                name="mailToken"
                label={s.hasMail ? "Replace email token" : "Email token"}
                optional
                minLength={1}
              />
              {toggle("orders", "Send new order status updates", s.orders)}
              {toggle(
                "campaigns",
                "Continue confirmed campaigns automatically",
                s.campaigns,
              )}
              <label className="wide">
                Order message · {"{invoice}"} and {"{status}"}
                <textarea
                  name="template"
                  defaultValue={s.template}
                  maxLength={1500}
                />
              </label>
              <h3 className="wide">Settlement feed</h3>
              {field("bank", "HTTPS bank feed", undefined, s.bank, true)}
              <Field
                name="bankToken"
                type="password"
                autoComplete="new-password"
                minLength={1}
                label={s.hasBank ? "Replace bank token" : "Bank token"}
                optional
              />
              {toggle("feed", "Automatically match paid transactions", s.feed)}
              {field(
                "minutes",
                "Bank interval (minutes)",
                ["5", "15", "30", "60", "180", "360"],
                s.minutes,
              )}
              {toggle("bankClear", "Remove saved bank token")}
              {toggle("mailClear", "Remove saved email token")}
              <small className="wide">
                Use trusted provider endpoints only. Changing an endpoint
                requires a new token. Orders are sent from activation onward.
                Campaigns require a confirmed first batch.
              </small>
            </Form>,
            true,
          )}
          <div className="workBar">
            {["backup", "bank", "mail"].map((job) => (
              <Form
                key={job}
                kind="runJob"
                extra={{ job }}
                submit={"Run " + job + " now"}
              />
            ))}
          </div>
          {report({
            "Run history": rows("taskLog").map((r: any) => ({
              Date: time(r.created),
              Task: r.x.job,
              Trigger: r.x.manual ? "Manual" : "Scheduled",
              Result: r.x.message,
            })),
            Exceptions: rows("bankException").map((r: any) => r.x),
            Backups: rows("verified").map((r: any) => ({
              Date: time(r.created),
              Archive: r.x.key,
            })),
          })}
        </>
      )}
      {page === "accounts" && (
        <>
          {setting}
          {!p.enabled && (
            <p>
              Books are closed. An administrator can initialize opening values
              above.
            </p>
          )}
          {range}
          {stats({
            Debit: money(sum("Debit")),
            Credit: money(sum("Credit")),
            "Net result": money(income(pnl)),
          })}
          {p.enabled &&
            block(
              "New voucher or journal",
              <Form kind="voucher" submit="Post voucher">
                {doc}
                {amt}
                {field("debit", "Debit", ctl)}
                {field("credit", "Credit", ctl)}
                {note}
                <small>
                  For a payment, credit Cash or Bank. For a receipt, debit Cash
                  or Bank.
                </small>
              </Form>,
            )}
          {block(
            "Add account",
            <Form kind="newAccount" submit="Add account">
              {field("reference", "Account name")}
              {field("type", "Classification", [
                "Asset",
                "Liability",
                "Equity",
                "Income",
                "Expense",
              ])}
            </Form>,
          )}
          {block(
            "Correct a manual voucher",
            <Form kind="reverseJournal" submit="Post reversal">
              {field(
                "entry",
                "Original voucher",
                ledger
                  .filter((r: any) => r.x.manual)
                  .map((r: any) => ({ id: r.id, name: r.x.ref })),
              )}
              {doc}
              {note}
            </Form>,
          )}
          {report({
            "General ledger": lines,
            "Trial balance": trial(periods),
            "Profit and loss": pnl,
            "Balance sheet": [
              ...balance.filter(
                (r) => !["Expense", "Income"].includes(String(r.Type)),
              ),
              {
                Account: "Cumulative result",
                Type: "Equity",
                Credit: Math.max(0, income(balance)) / 100,
                Debit: Math.max(0, -income(balance)) / 100,
              },
            ],
            "Cash book": lines.filter((l: any) => l.Account === "Cash"),
            "Bank book": lines.filter((l: any) => l.Account === "Bank"),
            "Cash flow": lines
              .filter((l: any) => ["Cash", "Bank"].includes(l.Account))
              .map((l: any) => ({
                ...l,
                Net: +(l.Debit - l.Credit).toFixed(2),
              })),
            "Customer ledger": lines.filter((l: any) =>
              l.Party.startsWith("Customer"),
            ),
            Receivables: people.map((c: any) => ({
              Customer: c.code,
              Name: c.name,
              Outstanding: c.balance,
              Limit: c.credit,
            })),
            Sales: erp.sales.filter(inRange),
            "Daily sales": [...daily.values()].map((x) => ({
              ...x,
              Paid: x.Paid / 100,
              Unpaid: x.Unpaid / 100,
            })),
            "Sales ledger": lines.filter((r: any) =>
              ["Sales", "Returns"].includes(r.Account),
            ),
            "Purchase ledger": lines.filter(
              (r: any) => r.Account === "Payables",
            ),
            "Gross profit": pnl
              .filter((x) => ["Sales", "Returns", "COGS"].includes(x.Account))
              .map((x) => ({
                Account: x.Account,
                Contribution: +(x.Credit - x.Debit).toFixed(2),
              })),
            "POS shifts": rows("drawer")
              .filter(inRange)
              .map((r: any) => ({
                Date: time(r.created),
                User: r.actor,
                ...r.x,
              })),
            "Credit notes": rows("return")
              .filter((r: any) => r.x.amount)
              .map((r: any) => r.x),
          })}
        </>
      )}
      {page === "valuation" && (
        <>
          {range}
          {stats({
            Method: p.costing || "Not opened",
            "Stock value": p.enabled
              ? money(pools.reduce((n: number, x: any) => n + x.balance, 0))
              : "—",
            "Reserved units": erp.reserved.reduce(
              (n: number, x: any) => n + x.Quantity,
              0,
            ),
          })}
          {!p.enabled && (
            <p>
              Open the books under Accounting to capture cost history. The
              original movements remain under Inventory.
            </p>
          )}
          {report({
            "Stock ledger": rows("costMove")
              .filter(inRange)
              .map(({ x, actor, created }: any) => ({
                Date: time(created),
                Reference: movements.get(x.movement) || x.ref,
                Product: x.product,
                SKU: x.sku,
                Warehouse: x.warehouse,
                Type: x.type,
                Opening: x.before,
                In: Math.max(0, x.after - x.before),
                Out: Math.max(0, x.before - x.after),
                Closing: x.after,
                UnitCost: (
                  x.value /
                  100 /
                  Math.abs(x.after - x.before)
                ).toFixed(4),
                Value: x.balance / 100,
                User: actor,
                Remarks: x.reason,
              })),
            "By warehouse": aggregate("warehouse"),
            "By product": aggregate("product"),
            Valuation: pools.map((r: any) => ({
              Product: r.product,
              Warehouse: r.warehouse,
              Quantity: r.qty,
              Value: r.balance / 100,
            })),
            Aging: pools.flatMap((r: any) =>
              r.layers.map((l: any) => ({
                Product: r.product,
                Warehouse: r.warehouse,
                Days: age(l.at),
                Units: l.qty,
                Value: l.value / 100,
              })),
            ),
            "Dead stock": pools
              .filter(
                (r: any) =>
                  r.qty && Number(age(r.lastSale || r.layers[0]?.at)) >= p.days,
              )
              .map((r: any) => ({
                Product: r.product,
                Warehouse: r.warehouse,
                LastSale: r.lastSale || "None since receipt",
                Units: r.qty,
              })),
            Reservations: erp.reserved,
            "Gross by item": erp.profit,
          })}
        </>
      )}

      {page === "procurement" && (
        <>
          <div className="workBar">
            <a href="/admin/suppliers">Suppliers and receipts →</a>
          </div>
          {["requestPO", "vendorRate"].map((k, i) =>
            block(
              i ? "Supplier price list" : "Purchase requisition",
              <Form
                kind={k}
                submit={i ? "Save supplier price" : "Request approval"}
              >
                {doc}
                {field("supplier", "Supplier", suppliers)}
                {item}
                {wh}
                {qty}
                <Field
                  name="amount"
                  type="number"
                  min=".01"
                  step=".01"
                  label="Unit price"
                />
                {note}
              </Form>,
              !i,
            ),
          )}
          {["vendorBill", "purchaseReturn"].map((k, i) =>
            block(
              i ? "Return goods for supplier credit" : "Match purchase invoice",
              <Form
                kind={k}
                submit={i ? "Return and credit" : "Record invoice"}
              >
                {doc}
                {field(
                  "entry",
                  "Goods receipt",
                  rows("receipt").map((r: any) => ({
                    id: r.id,
                    name:
                      r.x.reference +
                      " · " +
                      r.x.product +
                      " · " +
                      money(r.x.amount),
                  })),
                )}
                {i ? (
                  <>
                    {qty}
                    {note}
                  </>
                ) : (
                  amt
                )}
              </Form>,
            ),
          )}
          {report({
            "Purchase history": entries
              .filter((r: any) => r.kind !== "supplier")
              .map(({ x, created, kind }: any) => ({
                Date: time(created),
                Type: kind,
                Reference: x.ref || x.reference,
                Product: x.product || "",
                Supplier:
                  suppliers.find((s: any) => s.id === x.supplier)?.name || "",
                Qty: x.qty || "",
                Amount: (x.amount ?? x.unit * x.qty) / 100 || 0,
              })),
            "Supplier prices": rows("vendorRate").map(({ x }: any) => ({
              Supplier: suppliers.find((s: any) => s.id === x.supplier)?.name,
              Product: x.product,
              Units: x.qty,
              UnitPrice: x.unit / 100,
              Note: x.note,
            })),
            "Supplier outstanding": rows("supplier").map(({ id, x }: any) => ({
              Supplier: x.name,
              Due:
                entries
                  .filter(
                    (e: any) =>
                      e.x.supplier === id &&
                      ["receipt", "supplierPayment", "supplierCredit"].includes(
                        e.kind,
                      ),
                  )
                  .reduce(
                    (n: number, r: any) =>
                      n + (r.kind === "receipt" ? 1 : -1) * r.x.amount,
                    x.opening,
                  ) / 100,
            })),
          })}
        </>
      )}
      {page === "traceability" && (
        <>
          {block(
            "Register inventory",
            <Form kind="trackUnit" submit="Register identifier">
              {doc}
              {item}
              {wh}
              {field("type", "Tracking method", ["Serial", "IMEI", "Batch"])}
              {field("serial", "Unique identifier")}
              {qty}
              {field("batch", "Lot", undefined, "", true)}
              <Field name="expiry" type="date" optional />
            </Form>,
            true,
          )}
          {block(
            "Link to sales invoice",
            <Form kind="releaseUnit" submit="Confirm dispatch link">
              {field(
                "entry",
                "Identifier",
                rows("trackUnit").map(({ id, x }: any) => ({
                  id,
                  name: x.product + " · " + x.code,
                })),
              )}
              {field("reference", "Invoice number")}
              {note}
            </Form>,
          )}
          <Report
            rows={entries.map(({ x, kind }: any) => ({
              Identifier: x.code,
              SKU: x.product,
              Warehouse: x.warehouse,
              Type: x.type,
              Qty: x.qty,
              Batch: x.batch,
              Expiry: x.expiry,
              Status:
                kind === "issuedUnit"
                  ? "Issued"
                  : x.expiry && x.expiry < day(new Date())
                    ? "Expired"
                    : "Registered",
              Invoice: x.invoice || "",
            }))}
          />
        </>
      )}
      {page === "documents" && (
        <>
          {block(
            "Sales quotation",
            <Form kind="quoteDoc" submit="Save quotation">
              {doc}
              {field(
                "customer",
                "Customer",
                people.map((x: any) => ({
                  id: x.id,
                  name: x.code + " · " + x.name,
                })),
              )}
              {item}
              {qty}
              <Field
                name="amount"
                type="number"
                min=".01"
                step=".01"
                label="Unit rate"
              />
              {note}
            </Form>,
            true,
          )}
          {block(
            "Delivery note",
            <Form kind="deliveryDoc" submit="Issue delivery note">
              {field("reference", "Invoice number")}
              {note}
            </Form>,
          )}
          <Report
            rows={entries.map(({ kind, x, created }: any) => ({
              Date: time(created),
              Type: kind === "quoteDoc" ? "Quotation" : "Delivery note",
              Reference: x.ref,
              Customer: people.find((c: any) => c.id === +x.customer)?.name,
              Items:
                x.items?.map((a: any) => a.join(" × ")).join(", ") ||
                x.product + " × " + x.qty,
              Amount: x.unit ? (x.unit * x.qty) / 100 : "",
              Note: x.note,
            }))}
          />
        </>
      )}
      {page === "approvals" && (
        <>
          {stats({ Pending: pending.length, Decisions: decisions.size })}
          {pending.map((r: any) =>
            block(
              type(r) + " · " + r.x.ref,
              <>
                <div className="decisionData">
                  {Object.entries({ ...r.x, ...r.x.coupon })
                    .filter(([k]) => k !== "coupon")
                    .map(([k, v]) => (
                      <p key={k}>
                        {k} <b>{k === "unit" ? money(+v) : String(v)}</b>
                      </p>
                    ))}
                </div>
                {r.actor === user.id ? (
                  <p>Waiting for another reviewer.</p>
                ) : (
                  <div className="workspacePanels">
                    {["approveRequest", "rejectRequest"].map((k, i) => (
                      <Form
                        key={k}
                        kind={k}
                        extra={{ entry: r.id }}
                        submit={i ? "Reject" : "Approve"}
                      >
                        {field("note", "Decision reason")}
                      </Form>
                    ))}
                  </div>
                )}
              </>,
            ),
          )}
          <Report
            rows={rows("decision").map(({ actor, x, created }: any) => ({
              Date: time(created),
              Reference: x.ref,
              Approver: actor,
              Decision: x.approved ? "Approved" : "Rejected",
              Reason: x.note,
            }))}
          />
        </>
      )}
    </div>
  );
}
