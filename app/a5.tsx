import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Globe, CreditCard } from "lucide-react";

type Line = {
  id: string;
  name: string;
  details?: string;
  qty: number;
  unit: number;
  warranty?: number;
  extraMonths?: number;
  extraDays?: number;
  deduction?: number;
  warrantyFee?: number;
};
type Order = {
  id: string;
  channel: string;
  customer: { code: string };
  paid?: boolean;
  amountPaid?: number;
  lines: Line[];
  info: {
    name: string;
    address: string;
    postal?: string;
    phone: string;
    delivery: string;
    courier?: string;
    payment: string;

    discount: number;
    coupon: number;
    tax?: number;
    includedTax?: number;
    packing?: number;
    charge?: number;
    previousBankDue?: number;
    shortfall?: number;
    rewards?: number;
  };
};
type Props = {
  order: Order;
  print: { qr: string; bar: string; warranty?: string };
  logo: ReactNode;
  date: string;
  onReady: (ok: boolean) => void;
};
type Page = { start: number; end: number; previous: number; running: number };
const decimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const rs = (c: number) => decimal.format(c / 100);
const cents = (n: number | string) => Math.round(Number(n) * 100);
const total = (l: Line) => cents(l.unit) * l.qty;

// Measure at print width. The summary lives in the footer, so only
// additional payment information needs space after the final item.
function paginate(body: HTMLElement, lines: Line[]) {
  const height = (selector: string) =>
    body.querySelector(selector)?.getBoundingClientRect().height ?? 0;
  const space =
    body.getBoundingClientRect().height -
    height(".xmColumns") -
    height(".xmMeta");
  const extra = height(".xmSettlement");
  const rows = Array.from(
    body.querySelectorAll(".xmRow"),
    (el) => el.getBoundingClientRect().height,
  );
  const pages: Page[] = [];
  let start = 0,
    running = 0;
  while (start < rows.length) {
    let used = 0,
      end = start;
    const previous = running;
    while (end < rows.length) {
      const tail = end === rows.length - 1 ? extra : 0;
      if (used + rows[end] + tail > space) break;
      used += rows[end];
      running += total(lines[end++]);
    }
    if (end === start) return [];
    pages.push({ start, end, previous, running });
    start = end;
  }
  // Avoid a nearly empty last sheet without adding pages or splitting rows.
  if (pages.length > 1) {
    const last = pages[pages.length - 1];
    const prior = pages[pages.length - 2];
    let occupied = extra + rows.slice(last.start).reduce((a, b) => a + b, 0);
    let preceding = rows
      .slice(prior.start, prior.end)
      .reduce((a, b) => a + b, 0);
    while (occupied < space / 3 && prior.end > prior.start + 1) {
      const idx = prior.end - 1;
      if (occupied + rows[idx] > Math.min(space, preceding)) break;
      occupied += rows[idx];
      preceding -= rows[idx];
      last.start = prior.end = idx;
      last.previous = prior.running -= total(lines[idx]);
    }
  }
  return pages;
}

function Billing({ order, date }: { order: Order; date: string }) {
  const { info } = order;
  const postcode = info.postal?.trim();
  return (
    <div className="xmMeta">
      <div className="xmFacts">
        <div>
          <b>DATE</b>
          <span>:</span>
          {date}
        </div>
        <div>
          <b>CUSTOMER ID</b>
          <span>:</span>
          {order.customer.code}
        </div>
        <div>
          <b>Order</b>
          <span>:</span>
          {order.channel === "Web" ? "ONLINE : WEB" : order.channel}
        </div>
      </div>

      <div className="xmBilling">
        <b>Bill to</b>
        <div>
          <strong>{info.name}</strong>
          <div>
            {info.address}
            {postcode && !info.address?.includes(postcode)
              ? " " + postcode
              : ""}
          </div>
          <div>{info.phone}</div>
        </div>
      </div>
    </div>
  );
}
function Rows({ lines, start }: { lines: Line[]; start: number }) {
  return (
    <>
      <div className="xmColumns">
        <b>#</b>
        <b>Code</b>
        <b>Description</b>
        <b>Qty</b>
        <b>Rate</b>
        <b>Amount</b>
      </div>
      {lines.map((l, i) => (
        <div className="xmRow" key={start + i} data-cents={total(l)}>
          <div>{start + i + 1}</div>
          <div>{l.id}</div>
          <div>
            <b>{l.name}</b>
            {l.details && <div>{l.details}</div>}
          </div>
          <div>{l.qty}</div>
          <div>{decimal.format(l.unit)}</div>
          <div>{decimal.format(total(l) / 100)}</div>
        </div>
      ))}
    </>
  );
}
function Summary({
  order,
  subtotal,
  settlement = false,
}: {
  order: Order;
  subtotal: number;
  settlement?: boolean;
}) {
  const { info } = order;
  const amount = subtotal - cents(info.discount || 0) - cents(info.coupon || 0);
  // Keep recorded delivery charges and redeemed rewards distinct from the merchandise total.
  const due =
    amount +
    cents(info.tax || 0) +
    cents(info.packing || 0) +
    cents(info.charge || 0) -
    cents(info.rewards || 0);
  const paid =
    order.amountPaid != null
      ? cents(order.amountPaid)
      : order.paid == null
        ? null
        : order.paid
          ? due-cents(info.shortfall||0)
          : 0;
  const field = (k: string, v: number) => (
    <div>
      <span>{k}</span>
      <b>{rs(v)}</b>
    </div>
  );
  if (settlement)
    return paid != null ||
      info.tax ||
      info.includedTax ||
      info.rewards ||
      info.charge ||
      info.packing ? (
      <div className="xmSettlement">
        {!!info.rewards && field("Rewards", -cents(info.rewards))}
        {!!info.tax && field("Tax", cents(info.tax))}
        {!!info.includedTax && field("Incl. tax", cents(info.includedTax))}
        {!!info.packing && field("Packing", cents(info.packing))}
        {!!info.charge && field("Delivery charge", cents(info.charge))}

        {paid != null && (
          <>
            {info.payment==="Bank Transfer"&&!!info.previousBankDue&&field(info.previousBankDue>0?"Prior due":"Credit",Math.round(info.previousBankDue*100))}
            {info.payment==="Bank Transfer"&&!!info.previousBankDue&&field("To settle at issue",Math.max(0,due+Math.round(info.previousBankDue*100)))}
            {field("Amount paid", paid)}
            {field("Balance due", due - paid)}
          </>
        )}
      </div>
    ) : null;
  return (
    <div className="xmSummary">
      {field("Subtotal", subtotal)}
      {field("Discount", -cents(info.discount || 0) || 0)}
      {field("Coupon", -cents(info.coupon || 0) || 0)}
      {field("Total", due)}
    </div>
  );
}
function Branches() {
  return (
    <div className="xmBranches">
      <div>
        <b>X MART LCD</b>66 1st Cross St, Colombo 01100
      </div>
      <div>
        <b>X MART MOBILE PVT LTD.</b>171 Main St, Colombo 00100
      </div>
      <div>
        <b>XMART MOBILE</b>73, 1st Cross St, Colombo 01100
      </div>
    </div>
  );
}
export function A5Invoice({ order, logo, print, date, onReady }: Props) {
  const probe = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<Page[] | null>(null);
  const { info, lines } = order;
  useLayoutEffect(() => {
    let active = true;
    onReady(false);
    const measure = () => {
      if (!active || !probe.current) return;
      const result = paginate(probe.current, lines);
      setPages(result);
      onReady(result.length > 0);
    };
    const fonts = document.fonts;
    Promise.all(
      [400, 500, 600, 700].map((weight) => fonts.load(weight + " 8pt Poppins")),
    )
      .then(() => fonts.ready)
      .then(measure);
    return () => {
      active = false;
    };
  }, [order, onReady, lines]);
  return (
    <>
      <div className="xmProbe" aria-hidden="true">
        <div className="xmSheet">
          <div />
          <div className="xmBody" ref={probe}>
            <Billing order={order} date={date} />
            <Rows lines={lines} start={0} />

            <Summary
              settlement
              order={order}
              subtotal={lines.reduce((sum, l) => sum + total(l), 0)}
            />
          </div>
          <div />
        </div>
      </div>
      {!pages ? (
        <p role="status">Preparing A5 invoice…</p>
      ) : pages.length === 0 ? (
        <p role="alert">
          Invoice content cannot fit safely on A5. Check the billing address and
          individual product descriptions before printing.
        </p>
      ) : (
        <div className="xmPreview" tabIndex={0} aria-label="A5 invoice preview">
          {pages.map((p, index) => (
            <section
              className="xmSheet"
              key={p.start}
              aria-label={"Page " + (index + 1) + " of " + pages.length}
            >
              <div className="xmHeader">
                <div className="xmBrand">
                  <div>
                    {logo}
                    <small>MOBILE PHONES | ACCESSORIES</small>
                  </div>
                  <a href="https://www.xmart.lk">
                    <Globe />
                    <div>
                      FOR ONLINE <b>ORDERS</b>
                      <strong>
                        www.xmart<span>.lk</span>
                      </strong>
                    </div>
                  </a>
                </div>
                <div className="xmTitle">
                  <strong>INVOICE</strong>
                  <div
                    className={
                      "xmCode" + (order.id.length > 15 ? " longCode" : "")
                    }
                  >
                    <b>{order.id}</b>
                    <div>
                      <img src={print.bar} alt="Invoice barcode" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="xmBody">
                <Billing order={order} date={date} />
                <Rows lines={lines.slice(p.start, p.end)} start={p.start} />
                {index === pages.length - 1 && (
                  <>
                    <Summary settlement order={order} subtotal={p.running} />
                  </>
                )}
              </div>
              <div
                className={
                  "xmFoot" +
                  (pages.length > 1 ? " multi" : "") +
                  (index < pages.length - 1 ? " continuing" : "")
                }
              >
                {pages.length > 1 && (
                  <div className="xmPage">
                    PAGE <b>{String(index + 1).padStart(2, "0")}</b> OF{" "}
                    <b>{String(pages.length).padStart(2, "0")}</b>
                  </div>
                )}
                <div className="xmThanks">
                  THANK YOU FOR CHOOSING{" "}
                  <b>
                    <span>X</span>MART.LK
                  </b>
                </div>
                <div className="xmMethods">
                  {index === pages.length - 1 && (
                    <a
                      href={
                        print.warranty ||
                        "/warranty?id=" + encodeURIComponent(order.id)
                      }
                    >
                      <img src={print.qr} alt="Warranty QR" />
                      <b>
                        Scan for
                        <br />
                        warranty
                        <br />
                        details
                      </b>
                    </a>
                  )}
                  <div>
                    <svg
                      viewBox="0 0 42 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.1"
                      aria-hidden="true"
                    >
                      <path d="M8 2h20l-3 17h-7M10 19H6l1-4M26 5h8l6 8-1 6h-3M29 19h-5M33 7l4 6h-6l1-6zM3 5h14M1 9h12M5 13h11" />
                      <circle cx="14" cy="19" r="3.4" />
                      <circle cx="32.5" cy="19" r="3.4" />
                    </svg>
                    <b>Delivery</b>
                    {info.delivery}
                    {info.courier ? " : " + info.courier : ""}
                  </div>
                  <div>
                    <CreditCard />
                    <b>Payment</b>
                    {info.payment}
                  </div>
                </div>
                {index === pages.length - 1 ? (
                  <Summary order={order} subtotal={p.running} />
                ) : (
                  <div className="xmCarry">
                    <div>
                      Page total <strong>{rs(p.running - p.previous)}</strong>
                    </div>
                    <div>
                      Running total <b>{rs(p.running)}</b>
                    </div>
                    <small>Continued on next page →</small>
                  </div>
                )}
                <Branches />
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
