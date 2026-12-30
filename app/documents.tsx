"use client";
import { useState } from "react";
import { Download, Printer, Truck, LoaderCircle } from "lucide-react";
export function DownloadPDF({
  ids,
  format = "A5",
  label = "Download PDF",
}: {
  ids: string[];
  format?: string;
  label?: string;
}) {
  const [busy, set] = useState(false),
    [error, report] = useState("");
  async function save() {
    set(true);
    report("");
    try {
      const res = await fetch("/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, format }),
      });
      if (
        !res.ok ||
        !res.headers.get("Content-Type")?.includes("application/pdf")
      )
        throw Error(
          res.headers.get("Content-Type")?.includes("text/plain")
            ? (await res.text()).slice(0, 150)
            : "Sign in again or retry the download.",
        );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download =
        res.headers
          .get("Content-Disposition")
          ?.match(/filename="([^"]+)"/)?.[1] || "XMART.pdf";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      report(e instanceof Error ? e.message : "Cannot download the document.");
    } finally {
      set(false);
    }
  }
  return (
    <span className="fileAction">
      <button
        type="button"
        className="outline"
        disabled={!ids.length || busy}
        aria-busy={busy}
        onClick={save}
      >
        {busy ? (
          <LoaderCircle className="pdfSpin" size={16} />
        ) : (
          <Download size={16} />
        )}
        {busy ? "Preparing PDF…" : label}
      </button>
      {error && <small role="alert">{error}</small>}
    </span>
  );
}
export function DispatchBatch({ orders }: { orders: any[] }) {
  const [selected, select] = useState<string[] | null>(null),
    [group, setGroup] = useState(0);
  const accepted = orders.filter(
    (o) =>
      o.info.delivery === "Courier" &&
      ["Confirmed", "Picking", "Packed"].includes(o.status),
  );
  const ready = accepted.filter(
    (o) => o.info.tracking && (o.paid || o.info.payment === "COD"),
  );
  const page = group * 200 >= ready.length ? 0 : group;
  const rows = ready.slice(page * 200, page * 200 + 200);
  const ids = rows
    .filter((o) => !selected || selected.includes(o.id))
    .map((o) => o.id);
  const key = rows.map((o) => o.id).join(",");
  if (!accepted.length) return null;
  return (
    <section className="dispatchBox">
      <div className="dispatchTop">
        <div>
          <h3>
            <Truck size={19} /> Courier slips
          </h3>
          <p>
            {ready.length} ready · {accepted.length - ready.length} awaiting
            tracking or payment
          </p>
        </div>
        {rows.length > 0 && (
          <div className="dispatchBtns">
            {ids.length > 0 && (
              <a
                className="solid"
                href={
                  "/invoice/" +
                  encodeURIComponent(ids[0]) +
                  "?label=1&batch=" +
                  encodeURIComponent(ids.join(",")) +
                  "&autoprint=1"
                }
                target="_blank"
                rel="noopener"
              >
                <Printer size={16} />
                Print ({ids.length})
              </a>
            )}
            <DownloadPDF
              ids={ids}
              format="label"
              label={"Download slips (" + ids.length + ")"}
            />
          </div>
        )}
      </div>
      {rows.length > 0 && (
        <details key={key}>
          <summary>Choose shipments · {ids.length} selected</summary>
          {ready.length > 200 && (
            <select
              aria-label="Shipment batch"
              value={page}
              onChange={(e) => {
                setGroup(+e.target.value);
                select(null);
              }}
            >
              {Array.from({ length: Math.ceil(ready.length / 200) }, (_, i) => (
                <option key={i} value={i}>
                  Batch {i + 1}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => select(ids.length === rows.length ? [] : null)}
          >
            {ids.length === rows.length ? "Clear selection" : "Select all"}
          </button>
          <div className="shipChoices">
            {rows.map((o) => (
              <label key={o.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(o.id)}
                  onChange={(e) =>
                    select(
                      e.target.checked
                        ? [...ids, o.id]
                        : ids.filter((id) => id !== o.id),
                    )
                  }
                />
                <span>
                  <b>{o.id}</b> · {o.info.name}
                  <br />
                  {o.info.courier} · {o.info.tracking}
                </span>
              </label>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
