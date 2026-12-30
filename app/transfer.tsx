"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { action } from "./action";
import { FileCheck2, ScanLine } from "lucide-react";
const money = (n: number) =>
  "Rs. " + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2 });
export function Receipt({
  order,
  banks,
  proof,
  orders = [],
  admin = false,
  staff = false,
}: any) {
  const [v, set] = useState<any>(proof ? { ...proof, proof: proof.id } : null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [note, say] = useState(""),
    router = useRouter();
  const bank = banks.find(
    (b: any) =>
      String(b.data.accountNumber || "").replace(/\D/g, "") ===
      String(v?.account || "").replace(/\D/g, ""),
  )?.data;
  const open = orders.filter(
    (o: any) =>
      o.buyer === order.buyer &&
      !o.paid &&
      o.status === "Payment pending" &&
      o.info.payment === "Bank Transfer",
  );
  async function run(kind: string, f?: File) {
    wait(true);
    fail("");
    say("");
    try {
      const form = new FormData();
      if (f) form.set("file", f);
      const r: any = await action(kind, { ...v, id: order.id }, form);
      if (r.error) {
        fail(r.error);
        return;
      }
      if (f) {
        set(r);
        return;
      }
      say(
        r.status === "verified"
          ? r.cleared.length
            ? "Approved " + r.cleared.join(", ")
            : "Payment recorded. Please settle the remaining due."
          : r.status === "mismatch"
            ? "Sent for account review."
            : "Slip " +
              (r.status === "pending"
                ? "submitted for staff review."
                : r.status),
      );
      if (!proof) set(null);
      else set({ ...v, confirm: false, version: (v.version || 0) + 1 });
      router.refresh();
    } catch {
      fail("Could not process the slip. Please retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="proofCard stack">
      {proof && (
        <div className="between">
          <b>
            {proof.invoice} · {proof.status}
          </b>
          {staff && (
            <a target="_blank" rel="noopener" href={proof.slip}>
              View original ↗
            </a>
          )}
        </div>
      )}
      {!v ? (
        <label>
          <ScanLine size={18} /> Upload a bank slip
          <input
            type="file"
            accept="image/*,application/pdf"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void run("scanDeposit", file);
              e.target.value = "";
            }}
          />
          <small>
            One image or PDF at a time, up to 5 MB. Use the first page for the
            receipt.
          </small>
        </label>
      ) : (
        <>
          <div className="proofFields">
            {["account", "date", "amount"].map((k, i) => (
              <label key={k}>
                {["Destination account", "Deposit date", "Amount (Rs.)"][i]}
                <input
                  type={["text", "date", "number"][i]}
                  min={i === 2 ? "0.01" : undefined}
                  step={i === 2 ? "0.01" : undefined}
                  value={v[k] || ""}
                  onChange={(e) =>
                    set({ ...v, [k]: e.target.value, confirm: false })
                  }
                />
              </label>
            ))}
          </div>
          <small>
            {bank
              ? bank.bankName + " · " + bank.accountName
              : "Account not recognized. Check the number or submit for review."}
          </small>
          {staff && proof && (
            <>
              <small>
                Scanned · {proof.raw.account || "—"} · {proof.raw.date || "—"} ·{" "}
                {proof.raw.amount || "—"}
              </small>
              {admin && open.length > 1 && (
                <details>
                  <summary>Choose invoices instead of oldest first</summary>
                  {open.map((o: any) => (
                    <label key={o.id}>
                      <input
                        type="checkbox"
                        checked={!!v.pick?.includes(o.id)}
                        onChange={(e) =>
                          set({
                            ...v,
                            confirm: false,
                            pick: e.target.checked
                              ? [...(v.pick || []), o.id]
                              : v.pick.filter((id: string) => id !== o.id),
                          })
                        }
                      />
                      {o.id} · {money(o.total)}
                    </label>
                  ))}
                  <small>Selected invoices must match the exact deposit.</small>
                </details>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={!!v.confirm}
                  onChange={(e) => set({ ...v, confirm: e.target.checked })}
                />{" "}
                I checked the credit against the bank record.
              </label>
            </>
          )}
          <div className="row">
            <button
              type="button"
              disabled={busy}
              className="outline"
              onClick={() => run("deposit")}
            >
              {proof ? "Save corrections" : "Submit slip"}
            </button>
            {!proof && (
              <button type="button" onClick={() => set(null)}>
                Replace
              </button>
            )}
            {proof && staff && (
              <>
                <button
                  type="button"
                  disabled={busy || !v.confirm || !bank}
                  className="solid"
                  onClick={() => run("verifyDeposit")}
                >
                  Verify & allocate
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Reject this slip? No credit will be applied."))
                      void run("rejectDeposit");
                  }}
                >
                  Reject
                </button>
              </>
            )}
          </div>
        </>
      )}
      <div role="status">
        {busy ? (
          "Processing slip…"
        ) : error ? (
          <span className="error">{error}</span>
        ) : (
          note
        )}
      </div>
    </section>
  );
}
export function ReviewQueue({ proofs = [], orders, user, banks }: any) {
  const [tab, show] = useState("pending");
  const tabs = ["pending", "mismatch", "verified", "rejected"];
  if (!proofs.length) return null;
  return (
    <details className="panel noPrint">
      <summary>
        <FileCheck2 size={18} /> Bank transfers ·{" "}
        {proofs.filter((p: any) => p.status === "pending").length} pending ·{" "}
        {proofs.filter((p: any) => p.status === "mismatch").length} unmatched
      </summary>
      <div className="row proofTabs">
        {tabs.map((t) => (
          <button
            key={t}
            className={tab === t ? "solid" : "outline"}
            onClick={() => show(t)}
          >
            {t === "mismatch" ? "Unmatched accounts" : t}
          </button>
        ))}
      </div>
      {!proofs.some((p: any) => p.status === tab) && (
        <p>No transfers in this queue.</p>
      )}
      {proofs
        .filter((p: any) => p.status === tab)
        .map((p: any) =>
          ["pending", "mismatch"].includes(tab) ? (
            <Receipt
              key={p.id + tab + p.version}
              proof={p}
              order={orders.find((o: any) => o.id === p.invoice)}
              orders={orders}
              banks={banks}
              staff
              admin={user.role === "Admin"}
            />
          ) : (
            <p key={p.id}>
              <a target="_blank" href={p.slip}>
                {p.invoice} ↗
              </a>{" "}
              · {p.date} · {money(p.amount)} · {p.bank} ·{" "}
              {p.cleared?.join(", ")}
            </p>
          ),
        )}
    </details>
  );
}
