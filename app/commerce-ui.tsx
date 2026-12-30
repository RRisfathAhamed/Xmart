"use client";
import { useState } from "react";
import {
  Boxes,
  MapPinned,
  Percent,
  DatabaseBackup,
  MailCheck,
  Landmark,
  ChevronDown,
} from "lucide-react";
import { action } from "./action";
import { allowed } from "./access";

const meta: any = {
  variants: [
    Boxes,
    "Independent stock by SKU",
    "Group options under one product. Each code has its own price, stock and movement history.",
  ],
  taxes: [
    Percent,
    "Product tax classes",
    "Assign a class in the product editor. Rates apply after discounts. Existing invoices keep their original amounts.",
  ],
  zones: [
    MapPinned,
    "District delivery rates",
    "Set an exception for a courier or PickMe. All other districts use the standard service charge.",
  ],
  reconciliation: [
    Landmark,
    "Match payments",
    "Check paid invoices against statement references. Matching leaves the original transaction unchanged.",
  ],
  campaigns: [
    MailCheck,
    "Newsletter campaigns",
    "Prepare messages for subscribed customers. Each send processes up to ten addresses.",
  ],
  backups: [
    DatabaseBackup,
    "Local recovery copies",
    "Archive the database and private uploads. Verification checks file hashes and reads the archive catalogue.",
  ],
};
const rs = (v: any) =>
  "Rs. " +
  Number(v).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const date = (v: any) =>
  new Date(v).toLocaleString("en-GB", { timeZone: "Asia/Colombo" });
export default function CommerceUI({
  shop,
  page,
  Field,
  Form,
  Report,
  districts,
}: any) {
  const {
    products,
    workspace,
    orders,
    archives,
    taxRules,
    zones,
    services,
    recipients,
    mailEnabled,
    emailStats,
    callbacks,
    user,
  } = shop;
  const [Icon, title, caption] = meta[page];
  const [busy, setBusy] = useState(false),
    [status, notify] = useState(""),
    [search, filter] = useState(""),
    [batch, preview] = useState<any[]>([]);
  async function run(kind: string, data: any = {}) {
    if (busy) return;
    setBusy(true);
    notify("");
    try {
      const result = await action(kind, data);
      if (result.error) notify(result.error);
      else {
        sessionStorage.setItem("flash", result.message || "Saved");
        location.reload();
      }
    } catch {
      notify(
        "Could not complete this action. Check the connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const tax = page === "taxes",
    rates = tax ? taxRules : zones;
  const match = (v: string) =>
    v.toLowerCase().includes(search.trim().toLowerCase());
  const find = (
    <input
      type="search"
      aria-label="Filter records"
      placeholder="Filter records"
      value={search}
      onChange={(e) => filter(e.target.value)}
    />
  );
  function rule(x: any = {}) {
    return (
      <Form
        kind={tax ? "taxRule" : "zone"}
        extra={x.id ? { id: x.id } : undefined}
        submit={
          x.id ? "Save changes" : tax ? "Create tax class" : "Create rate"
        }
      >
        {tax ? (
          <>
            <Field
              name="name"
              label="Class name"
              value={x.name}
              readOnly={!!x.id}
              maxLength={60}
            />
            <Field
              name="mode"
              label="Price treatment"
              options={["Added", "Included"]}
              value={x.inclusive ? "Included" : "Added"}
            />
          </>
        ) : (
          <>
            <Field
              name="service"
              options={
                x.id
                  ? [x.service]
                  : [...services.map((s: any) => s.name), "PickMe"]
              }
              value={x.service}
            />
            <Field
              name="district"
              options={x.id ? [x.district] : districts}
              value={x.district}
            />
          </>
        )}
        <Field
          name="rate"
          type="number"
          min="0"
          step="0.01"
          max={tax ? 100 : 1000000}
          label={tax ? "Rate (%)" : "Delivery (Rs.)"}
          value={x.rate}
        />
        <label className="editSwitch">
          <input
            type="checkbox"
            name="active"
            defaultChecked={x.active ?? true}
          />{" "}
          Active
        </label>
      </Form>
    );
  }
  const groups = new Map<string, any[]>();
  if (page === "variants")
    for (const p of products) {
      const g = p.plan?.variantGroup;
      if (g) groups.set(g, [...(groups.get(g) || []), p]);
    }
  const matches = workspace.filter((x: any) => x.kind === "reconciled");
  const matched = new Set(matches.map((x: any) => x.data.invoice));
  const outstanding =
    page === "reconciliation"
      ? orders.filter(
          (o: any) => o.paid && o.status !== "Cancelled" && !matched.has(o.id),
        )
      : [];
  const reference = (o: any) =>
    callbacks.find(
      (x: any) => x.invoice === o.id && x.status === "Card payment received",
    )?.reference ||
    o.info.reference ||
    "";
  function campaign(x: any = { data: {} }) {
    return (
      <Form
        kind="campaign"
        extra={x.id ? { id: x.id } : undefined}
        submit="Save draft"
      >
        <Field name="subject" value={x.data.subject} maxLength={120} />
        <Field
          name="segment"
          label="Audience"
          options={[
            "All",
            "Retail",
            "Wholesale",
            "Dealer",
            "Guest",
            "Abandoned carts",
          ]}
          value={x.data.segment || "All"}
        />
        <label className="wide">
          Message
          <textarea
            name="body"
            rows={6}
            required
            maxLength={6000}
            defaultValue={x.data.body}
          />
        </label>
      </Form>
    );
  }
  return (
    <div className="controlDesk">
      <section className="controlHero">
        <span>
          <Icon size={25} />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{caption}</p>
        </div>
      </section>
      {status && <p role="alert">{status}</p>}
      {page === "variants" && (
        <>
          <div className="workBar">
            {find}
            <a className="solid" href="/admin/product">
              Add product
            </a>
          </div>
          {!groups.size && (
            <section className="workPanel">
              <h3>Set up your first group</h3>
              <p>
                Give related products the same variant group and a different
                variation label for each option. Leave the compatibility group
                blank.
              </p>
              <a href="/admin/products">Edit existing products →</a>
            </section>
          )}
          {[...groups]
            .filter(([g, items]) =>
              match(
                g + items.map((p) => [p.id, p.name, p.plan.variations]).join(),
              ),
            )
            .map(([g, items]) => (
              <section key={g} className="workPanel">
                <div className="between">
                  <h3>{g}</h3>
                  <a href={"/admin/product?variant=" + encodeURIComponent(g)}>
                    + Add option
                  </a>
                </div>
                {items.map((p) => (
                  <div className="controlRow" key={p.id}>
                    <a href={"/admin/product?id=" + encodeURIComponent(p.id)}>
                      {p.plan.variations}
                      <small>
                        {p.id} · {p.name}
                        {!p.active ? " · Inactive" : ""}
                      </small>
                    </a>
                    <span>{rs(p.price)}</span>
                    <strong>
                      {p.stock || 0} available
                      <small>
                        {p.inventory
                          ?.map((x: any) => x.warehouse + " · " + x.qty)
                          .join(" / ")}
                      </small>
                    </strong>
                    {allowed(user, "inventory") && (
                      <a
                        href={
                          "/admin/inventory?sku=" + encodeURIComponent(p.id)
                        }
                      >
                        Adjust stock
                      </a>
                    )}
                  </div>
                ))}
              </section>
            ))}
        </>
      )}
      {(tax || page === "zones") && (
        <>
          <div className="workspacePanels">
            <section className="workPanel">
              <h3>{tax ? "New tax class" : "New district rate"}</h3>
              {rule()}
            </section>
            <section className="workPanel">
              <h3>
                {rates.filter((x: any) => x.active).length} active ·{" "}
                {rates.length} total
              </h3>
              {find}
              {!rates.length && (
                <p>
                  {tax
                    ? "Products without an active class keep their original prices."
                    : "Standard delivery rates apply in all districts."}
                </p>
              )}
              {rates
                .filter((x: any) =>
                  match(tax ? x.name : x.service + x.district),
                )
                .map((x: any) => (
                  <details key={x.id}>
                    <summary>
                      {tax ? x.name : x.district + " · " + x.service}
                      <b>
                        {tax
                          ? x.rate + "% " + (x.inclusive ? "included" : "added")
                          : rs(x.rate)}
                        {!x.active ? " · Off" : ""}
                      </b>
                      <ChevronDown size={16} />
                    </summary>
                    {rule(x)}
                  </details>
                ))}
            </section>
          </div>
          {tax && (
            <>
              <h3>Tax by invoice</h3>
              <Report
                rows={orders
                  .filter((o: any) => o.info.tax || o.info.includedTax)
                  .map((o: any) => ({
                    Invoice: o.id,
                    Date: date(o.created),
                    Status: o.status,
                    Added: o.info.tax || 0,
                    Included: o.info.includedTax || 0,
                    Total: o.total,
                  }))}
              />
              <h3>Return tax adjustments</h3>
              <Report rows={shop.taxAdjustments} />
            </>
          )}
        </>
      )}
      {page === "backups" && (
        <section className="workPanel">
          <div className="workBar">
            <h3>Archive history</h3>
            <button
              className="solid"
              disabled={busy}
              onClick={() => run("backup")}
            >
              {busy ? "Checking files…" : "Create backup"}
            </button>
          </div>
          {archives.map((x: any) => (
            <div key={x.key} className="controlRow">
              <strong>
                {date(Number(x.key.split("-")[0]))}
                <small>{x.key}</small>
              </strong>
              <span>
                {(x.size / 1048576).toFixed(2)} MB · {x.uploads} files
                <small>
                  {workspace.find((e: any) => e.data.key === x.key)
                    ? "Verified " +
                      date(
                        workspace.find((e: any) => e.data.key === x.key)
                          .created,
                      )
                    : "Verify before recovery"}
                </small>
              </span>
              <button
                disabled={busy}
                className="outline"
                onClick={() => run("verifyBackup", { id: x.key })}
              >
                Verify integrity
              </button>
            </div>
          ))}
          <details>
            <summary>
              Recovery instructions
              <ChevronDown size={16} />
            </summary>
            <p>
              Keep an encrypted copy off this machine. From the project
              directory, use the archive ID to restore to a new database. The
              live database stays in place. Recover uploads separately from the
              archive.
            </p>
            <code>node --env-file=.env backup.cjs restore ARCHIVE_ID</code>
          </details>
        </section>
      )}
      {page === "campaigns" && (
        <div className="workspacePanels">
          <section className="workPanel">
            <h3>Compose email</h3>
            {campaign()}
            <small>
              {recipients.length} subscribed ·{" "}
              {recipients.filter((r: any) => r.cart).length} with carts inactive
              for 24 hours to 30 days
            </small>
            {!mailEnabled && (
              <p>
                Drafts only. Configure MARKETING_WEBHOOK, MARKETING_TOKEN and
                STORE_URL to enable sending.
              </p>
            )}
          </section>
          <section className="workPanel">
            <h3>Campaign history</h3>
            {find}
            {!workspace.length && (
              <p>Saved drafts will appear here for review.</p>
            )}
            {workspace
              .filter((x: any) => match(x.data.subject))
              .map((x: any) => {
                const stats = emailStats.filter(
                  (s: any) => s.campaign === x.id,
                );
                const count = (k: string) =>
                  stats.filter((s: any) => s.kind === k + "Email").length;
                const n = recipients.filter(
                  (r: any) =>
                    x.data.segment === "All" ||
                    x.data.segment === r.segment ||
                    (x.data.segment === "Abandoned carts" && r.cart),
                ).length;
                const draft = x.kind === "campaign";
                return (
                  <details key={x.id}>
                    <summary>
                      {x.data.subject}
                      <b>{draft ? "Draft" : count("accepted") + " accepted"}</b>
                      <ChevronDown size={16} />
                    </summary>
                    <small>
                      {x.data.segment} ·{" "}
                      {draft
                        ? n + " subscribers"
                        : count("queued") +
                          " queued · " +
                          count("failed") +
                          " failed · " +
                          count("sending") +
                          " sending · " +
                          count("skipped") +
                          " skipped"}
                    </small>
                    <p style={{ whiteSpace: "pre-wrap" }}>{x.data.body}</p>
                    {mailEnabled && (
                      <button
                        className="outline"
                        disabled={
                          busy ||
                          !(draft ? n : count("queued") + count("failed"))
                        }
                        onClick={() => {
                          if (
                            confirm(
                              "Send the next batch of up to 10 emails using the saved message?",
                            )
                          )
                            run("sendCampaign", { id: x.id, confirm: true });
                        }}
                      >
                        Send saved batch
                      </button>
                    )}
                    {draft && campaign(x)}
                  </details>
                );
              })}
          </section>
        </div>
      )}
      {page === "reconciliation" && (
        <>
          <section className="workPanel">
            <h3>
              {outstanding.length} unmatched · {matches.length} matched
            </h3>
            <Form kind="reconcile" submit="Match payment">
              <Field
                name="invoice"
                options={outstanding.map((o: any) => ({
                  id: o.id,
                  name: o.id + " · " + rs(o.total),
                }))}
              />
              <Field name="reference" label="Statement reference" />
              <Field
                name="amount"
                label="Amount (Rs.)"
                type="number"
                min="0"
                step="0.01"
              />
            </Form>
            <details>
              <summary>
                Import statement CSV
                <ChevronDown size={16} />
              </summary>
              <small>
                Use three plain columns with header invoice,reference,amount. Up
                to 500 rows per file.
              </small>
              <input
                type="file"
                accept=".csv"
                disabled={busy}
                onChange={async (e) => {
                  preview([]);
                  notify("");
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 500000) return notify("File exceeds 500 KB");
                  const [header, ...rows] = (await file.text())
                    .trim()
                    .split(/\r?\n/);
                  if (
                    header.toLowerCase() !== "invoice,reference,amount" ||
                    rows.length > 500
                  )
                    return notify("Check the CSV header and row limit");
                  const seen = new Set();
                  preview(
                    rows.map((row) => {
                      const parts = row.split(",").map((x) => x.trim()),
                        [invoice, referenceId, amount] = parts;
                      const order = outstanding.find(
                        (o: any) => o.id === invoice,
                      );
                      const valid =
                        parts.length === 3 &&
                        order &&
                        referenceId.length > 1 &&
                        !seen.has(invoice) &&
                        !seen.has("ref:" + referenceId.toUpperCase()) &&
                        /^\d+(\.\d{1,2})?$/.test(amount) &&
                        Number(amount) === Number(order.total) &&
                        (!reference(order) ||
                          reference(order).toUpperCase() ===
                            referenceId.toUpperCase());
                      if (valid) {
                        seen.add(invoice);
                        seen.add("ref:" + referenceId.toUpperCase());
                      }
                      return {
                        invoice,
                        reference: referenceId,
                        amount,
                        result: valid ? "Ready" : "Check row",
                      };
                    }),
                  );
                }}
              />
              {batch.length > 0 && (
                <>
                  <Report rows={batch} />
                  <button
                    className="solid"
                    disabled={busy || !batch.some((x) => x.result === "Ready")}
                    onClick={async () => {
                      if (!confirm("Match all ready rows?")) return;
                      setBusy(true);
                      for (const item of batch.filter(
                        (x) => x.result === "Ready",
                      )) {
                        try {
                          const r = await action("reconcile", item);
                          item.result = r.error || "Matched";
                        } catch {
                          item.result = "Check connection";
                        }
                        preview([...batch]);
                      }
                      setBusy(false);
                      notify(
                        "Statement processed. Refresh to update invoice lists.",
                      );
                    }}
                  >
                    Match ready rows
                  </button>
                </>
              )}
            </details>
          </section>
          <h3>Unmatched payments</h3>
          <Report
            rows={outstanding.map((o: any) => ({
              Invoice: o.id,
              Date: date(o.created),
              Method: o.info.payment,
              Reference: reference(o),
              Amount: o.total,
            }))}
          />
          <section className="workPanel">
            <h3>Matched transactions</h3>
            {find}
            {matches
              .filter((x: any) => match(x.data.invoice + x.data.reference))
              .map((x: any) => (
                <details key={x.id}>
                  <summary>
                    {x.data.invoice} · {x.data.reference}
                    <b>{rs(x.data.amount)}</b>
                    <ChevronDown size={16} />
                  </summary>
                  <Form
                    kind="unmatch"
                    extra={{ invoice: x.data.invoice }}
                    submit="Reverse match"
                  >
                    <Field
                      name="reason"
                      label="Correction reason"
                      minLength={4}
                    />
                  </Form>
                </details>
              ))}
          </section>
          <h3>Corrections and late payments</h3>
          <Report
            rows={[
              ...workspace
                .filter((x: any) => x.kind === "reversedMatch")
                .map((x: any) => ({
                  Invoice: x.data.invoice,
                  Reference: x.data.reference,
                  Reason: x.data.reason,
                })),
              ...callbacks
                .filter((x: any) => x.status.startsWith("Late"))
                .map((x: any) => ({
                  Invoice: x.invoice,
                  Reference: x.reference,
                  Reason: x.status,
                })),
            ]}
          />
        </>
      )}
    </div>
  );
}
