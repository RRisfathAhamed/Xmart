import { db, hash } from "./db";
import { allowed } from "./access";
export const chart: Record<string, string> = {
  Cash: "Asset",
  Bank: "Asset",
  Receivables: "Asset",
  Inventory: "Asset",
  Reserved: "Asset",
  Payables: "Liability",
  Advances: "Liability",
  Tax: "Liability",
  Refunds: "Liability",
  Opening: "Equity",
  Sales: "Income",
  OtherIncome: "Income",
  COGS: "Expense",
  Expenses: "Expense",
  Variance: "Expense",
  Returns: "Income",
};
export function ensure(ok: any, message = "Check the amount and reference") {
  if (!ok) throw Error(message);
}
export function cents(x: any) {
  const n = Math.round(Number(x) * 100);
  ensure(
    n >= 0 && Number.isSafeInteger(n) && Math.abs(Number(x) * 100 - n) < 0.0001,
  );
  return n;
}
const get = async (tx: any, id: string) =>
  (await tx.recordEntry.findUnique({ where: { id } }))?.data;
export const policy = async (tx: any = db) =>
  (await get(tx, "bookPolicy")) || {};
const put = (tx: any, kind: string, actor: number, data: any, id?: string) =>
  tx.recordEntry.create({ data: { id, kind, actor, data } });
export async function journal(
  tx: any,
  actor: number,
  key: string,
  ref: string,
  description: string,
  amounts: Record<string, number>,
  party = "",
  manual = false,
) {
  const lines = Object.entries(amounts).filter(([, v]) => v !== 0);
  if (!lines.length) return;
  ensure(
    lines.length > 1 &&
      lines.every(([k, v]) => k && Number.isSafeInteger(v)) &&
      lines.reduce((n, [, v]) => n + v, 0) === 0,
    "Unbalanced posting",
  );
  await put(
    tx,
    "journal",
    actor,
    { ref, description, lines, party, manual },
    "journal:" + hash(key),
  );
}
export const asset = (method: string) =>
  /cash/i.test(method) ? "Cash" : "Bank";
const pool = (p: string, w: string) => "pool:" + hash(JSON.stringify([p, w]));
export async function costMove(tx: any, m: any, opts: any = {}) {
  const rules = await policy(tx);
  if (!rules.enabled) return { movement: m.id } as any;
  const { product, warehouse, before, after, actor } = m;
  if (opts.source) {
    const source = await get(tx, "cost:" + opts.source);
    if (source)
      opts.value = Math.round(
        (source.value * (after - before)) / (source.before - source.after),
      );
    else opts.contra = "Variance";
  }
  const id = pool(product, warehouse),
    original = await get(tx, id);
  const layers: any[] = original?.layers || [];
  const item = await tx.product.findUniqueOrThrow({ where: { id: product } });
  const sku = (await get(tx, "merch-" + product))?.sku || product;
  const opening = before - layers.reduce((a, x) => a + x.qty, 0);
  ensure(opening >= 0, "Cost ledger does not agree with physical inventory");
  if (opening)
    await journal(
      tx,
      actor,
      "gap:" + m.id,
      "MOV-" + m.id,
      "Recognize previously uncosted stock",
      {
        Inventory: cents(item.cost) * opening,
        Variance: -cents(item.cost) * opening,
      },
    );
  if (opening)
    layers.push({ qty: opening, value: cents(item.cost) * opening, at: null });
  const qty = Math.abs(after - before);
  let value = 0;
  const taken: any[] = [];
  if (after > before) {
    value = opts.value ?? (opts.unit ?? cents(item.cost)) * qty;
    layers.push(
      ...(opts.layers || [{ qty, value, at: new Date().toISOString() }]),
    );
  } else {
    let left = qty;
    while (left) {
      const l = layers[0],
        n = Math.min(left, l.qty),
        portion = n === l.qty ? l.value : Math.round((l.value * n) / l.qty);
      taken.push({ ...l, qty: n, value: portion });
      value += portion;
      l.value -= portion;
      l.qty -= n;
      left -= n;
      if (!l.qty) layers.shift();
    }
  }
  const balance = layers.reduce((a, x) => a + x.value, 0);
  if (rules.costing === "Weighted average" && after) {
    let n = 0,
      used = 0;
    for (const l of layers) {
      n += l.qty;
      const v = Math.round((balance * n) / after);
      l.value = v - used;
      used = v;
    }
  }
  const data = {
    product,
    warehouse,
    sku,
    layers,
    balance,
    qty: after,
    updated: m.created.toISOString(),
    lastSale: opts.sale ? m.created.toISOString() : original?.lastSale || null,
  };
  await tx.recordEntry.upsert({
    where: { id },
    create: { id, actor, kind: "costPool", data },
    update: { data },
  });
  const ref = opts.ref || "MOV-" + m.id;
  await put(
    tx,
    "costMove",
    actor,
    {
      movement: m.id,
      product,
      warehouse,
      sku,
      before,
      after,
      value,
      balance,
      ref,
      reason: m.reason,
      type: opts.type || m.reason.split(" ")[0],
    },
    "cost:" + m.id,
  );
  const contra = opts.contra || "Variance";
  const delta = after > before ? value : -value;
  if (!opts.skip)
    await journal(
      tx,
      actor,
      "move:" + m.id,
      ref,
      m.reason,
      { Inventory: delta, [contra]: -delta },
      opts.party,
    );
  return { movement: m.id, value, taken } as any;
}
export async function movement(
  tx: any,
  product: string,
  warehouse: string,
  delta: number,
  actor: number,
  reason: string,
  opts: any = {},
) {
  const row = await tx.stock.upsert({
    where: { product_warehouse: { product, warehouse } },
    create: { product, warehouse, qty: delta },
    update: { qty: { increment: delta } },
  });
  ensure(row.qty >= 0, "Insufficient stock");
  const m = await tx.movement.create({
    data: {
      actor,
      product,
      warehouse,
      before: row.qty - delta,
      after: row.qty,
      reason,
    },
  });
  return costMove(tx, m, opts);
}
export async function salePosting(
  tx: any,
  sale: any,
  actor: number,
  created = false,
) {
  if (!(await policy(tx)).enabled) return;
  const { id, info, lines, buyer } = sale;
  const marker = "enrolled:" + id;
  if (created)
    await put(
      tx,
      "enrolled",
      actor,
      {
        invoice: id,
        movements: lines.flatMap((l: any) =>
          l.picks.map((p: any) => p.movement),
        ),
      },
      marker,
    );
  else if (!(await get(tx, marker))) return;
  const total = cents(sale.total),
    cash =
      info.payment === "Cash"
        ? total
        : info.payment === "Split"
          ? cents(info.cash)
          : 0;
  const party = "Customer " + buyer;
  const payment = "paid:" + id;
  const receipt = await get(tx, "journal:" + hash(payment));
  if (info.payment === "Credit" && created)
    await journal(
      tx,
      actor,
      "credit:" + id,
      id,
      "Credit sale",
      { Receivables: total, Advances: -total },
      party,
    );
  if (info.payment === "Credit" && sale.status === "Cancelled")
    await journal(
      tx,
      actor,
      "creditCancel:" + id,
      id,
      "Credit cancelled",
      { Receivables: -total, Advances: total },
      party,
    );
  if (sale.paid && !receipt)
    await journal(
      tx,
      actor,
      payment,
      id,
      "Customer receipt",
      { Cash: cash, Bank: total - cash, Advances: -total },
      party,
    );
  if (sale.status === "Cancelled" && receipt)
    await journal(
      tx,
      actor,
      "refund:" + id,
      id,
      "Cancellation payable",
      { Advances: total, Refunds: -total },
      party,
    );
  if (sale.status !== "Delivered") return;
  const tax = cents(info.tax || 0) + cents(info.includedTax || 0);
  const cost = (
    await tx.recordEntry.findMany({
      where: {
        id: {
          in: lines.flatMap((l: any) =>
            l.picks.map((p: any) => "cost:" + p.movement),
          ),
        },
      },
    })
  ).reduce((sum: number, r: any) => sum + r.data.value, 0);
  await journal(
    tx,
    actor,
    "delivery:" + id,
    id,
    "Delivered " + sale.channel,
    {
      [sale.paid || info.payment === "Credit" ? "Advances" : "Receivables"]:
        total,
      Sales: tax - total,
      Tax: -tax,
      COGS: cost,
      Reserved: -cost,
    },
    party,
  );
}
export async function supplierPosting(
  tx: any,
  actor: number,
  kind: string,
  key: string,
  ref: string,
  supplier: string,
  value: number,
  method: string,
) {
  if (!(await policy(tx)).enabled) return;
  const against = kind === "supplierPayment" ? asset(method) : "Variance";
  await journal(
    tx,
    actor,
    key,
    ref,
    kind,
    { Payables: value, [against]: -value },
    supplier,
  );
}
export const modules = [
  "accounts",
  "valuation",
  "procurement",
  "traceability",
  "documents",
  "approvals",
  "automation",
];
const grant: Record<string, string> = {
  bookSettings: "adminOnly",
  newAccount: "accounts",
  voucher: "accounts",
  reverseJournal: "accounts",
  requestPO: "procurement",
  vendorRate: "procurement",
  vendorBill: "procurement",
  purchaseReturn: "procurement",
  trackUnit: "traceability",
  releaseUnit: "traceability",
  quoteDoc: "documents",
  deliveryDoc: "documents",
  approveRequest: "approvals",
  rejectRequest: "approvals",
};
export function isERP(k: string) {
  return Object.hasOwn(grant, k);
}
export async function bookAction(kind: string, d: any, user: any) {
  ensure(allowed(user, grant[kind]), "Permission denied");
  const actor = user.id;
  const str = (k: string) =>
    String(d[k] || "")
      .trim()
      .slice(0, 200);
  await db.$transaction(
    async (tx) => {
      const ref = str("reference"),
        note = str("note"),
        product = str("product"),
        warehouse = str("warehouse"),
        supplier = str("supplier"),
        qty = Number(d.qty),
        value = cents(d.amount || 0);
      const key = kind + ":" + hash(ref.toUpperCase());
      const rules = await policy(tx);
      if (kind === "bookSettings") {
        ensure(
          ["Weighted average", "FIFO"].includes(d.costing) &&
            Number.isInteger(+d.days) &&
            +d.days > 0,
          "Choose a costing method and aging threshold",
        );
        ensure(
          !rules.enabled || rules.costing === d.costing,
          "Cost method is locked after opening. A controlled conversion is required.",
        );
        const data = {
          enabled: !!(rules.enabled || d.enable),
          days: +d.days,
          costing: d.costing,
          approvals: !!d.approvals,
        };
        if (!rules.enabled && data.enabled) {
          await tx.$executeRawUnsafe(
            'LOCK TABLE "Stock", "Sale", "Customer" IN SHARE ROW EXCLUSIVE MODE',
          );
          const rows = await tx.stock.findMany({
            where: { qty: { gt: 0 } },
            include: { item: { select: { cost: true } } },
          });
          const pools = rows.map((r) => ({
            kind: "costPool",
            actor,
            id: pool(r.product, r.warehouse),
            data: {
              product: r.product,
              warehouse: r.warehouse,
              qty: r.qty,
              balance: r.qty * cents(r.item.cost),
              layers: [
                { qty: r.qty, value: r.qty * cents(r.item.cost), at: null },
              ],
            },
          }));
          if (pools.length) await tx.recordEntry.createMany({ data: pools });
          const inventory = pools.reduce((s, p) => s + p.data.balance, 0);
          const receivable = Math.round(
            100 *
              Number(
                (await tx.customer.aggregate({ _sum: { balance: true } }))._sum
                  .balance || 0,
              ),
          );
          const entries = await tx.recordEntry.findMany({
            where: {
              kind: {
                in: [
                  "supplier",
                  "supplierPayment",
                  "supplierCredit",
                  "receipt",
                ],
              },
            },
          });
          const payable = entries.reduce(
            (n, r) =>
              n +
              (r.kind === "supplier"
                ? (r.data as any).opening
                : (r.kind === "receipt" ? 1 : -1) * (r.data as any).amount),
            0,
          );
          await put(
            tx,
            "bookOpening",
            actor,
            { inventory, receivable, payable },
            "bookOpening",
          );
          await journal(
            tx,
            actor,
            "opening",
            "OPEN",
            "Opening carrying values",
            {
              Inventory: inventory,
              Receivables: receivable,
              Payables: -payable,
              Opening: payable - inventory - receivable,
            },
          );
        }
        await tx.recordEntry.upsert({
          where: { id: "bookPolicy" },
          create: { id: "bookPolicy", kind: "bookPolicy", actor, data },
          update: { data },
        });
      } else if (kind === "newAccount") {
        ensure(
          ref &&
            !Object.hasOwn(chart, ref) &&
            ["Asset", "Liability", "Equity", "Income", "Expense"].includes(
              d.type,
            ),
        );
        await put(tx, "account", actor, { name: ref, type: d.type }, key);
      } else if (kind === "voucher" || kind === "reverseJournal") {
        ensure(
          rules.enabled && ref,
          "Open the books first and enter a unique reference",
        );
        if (kind === "voucher") {
          const accounts = { ...chart };
          for (const x of await tx.recordEntry.findMany({
            where: { kind: "account" },
          }))
            accounts[(x.data as any).name] = (x.data as any).type;
          ensure(
            value &&
              note &&
              d.debit !== d.credit &&
              [d.debit, d.credit].every(
                (a) =>
                  Object.hasOwn(accounts, a) &&
                  ![
                    "Inventory",
                    "Reserved",
                    "Payables",
                    "Receivables",
                    "Advances",
                  ].includes(a),
              ),
            "Use separate non-control accounts and a positive amount",
          );
          await journal(
            tx,
            actor,
            key,
            ref,
            note,
            { [d.debit]: value, [d.credit]: -value },
            "",
            true,
          );
        } else {
          await put(tx, "reversalReference", actor, { ref }, key);
          const j = await get(tx, d.entry);
          ensure(j?.manual && note, "Reverse manual vouchers only");
          await journal(
            tx,
            actor,
            "reversal:" + d.entry,
            ref,
            "Reversal of " + j.ref + " · " + note,
            Object.fromEntries(j.lines.map(([k, v]: any) => [k, -v])),
          );
        }
      } else if (
        kind === "requestPO" ||
        kind === "vendorRate" ||
        kind === "quoteDoc"
      ) {
        ensure(
          ref &&
            product &&
            value &&
            Number.isInteger(qty) &&
            qty > 0 &&
            qty <= 100000 &&
            Number.isSafeInteger(value * qty),
        );
        const item = await tx.product.findUniqueOrThrow({
          where: { id: product },
        });
        if (kind !== "quoteDoc") {
          await tx.recordEntry.findUniqueOrThrow({
            where: { id: supplier, kind: "supplier" },
          });
          ensure(warehouse);
        } else {
          await tx.customer.findFirstOrThrow({
            where: {
              id: +d.customer,
              role: { in: ["Retail", "Wholesale", "Dealer"] },
            },
          });
          ensure(value >= cents(item.minimum), "Below minimum selling price");
        }
        await put(
          tx,
          kind,
          actor,
          {
            ref,
            product,
            qty,
            unit: value,
            warehouse,
            supplier,
            customer: str("customer"),
            note,
          },
          key,
        );
      } else if (kind === "approveRequest" || kind === "rejectRequest") {
        const row = await tx.recordEntry.findUniqueOrThrow({
          where: { id: d.entry },
        });
        const x = row.data as any;
        ensure(
          row.actor !== actor &&
            [
              "requestPO",
              "adjustRequest",
              "discountRequest",
              "refundRequest",
            ].includes(row.kind),
          "Another authorised user must review this request",
        );
        ensure(note, "Enter the decision reason");
        const approved = kind === "approveRequest";
        await put(
          tx,
          "decision",
          actor,
          { ref: x.ref, entry: d.entry, approved, note },
          "decision:" + d.entry,
        );
        if (approved && row.kind === "discountRequest")
          await put(tx, "coupon", actor, x.coupon, "couponDecision:" + d.entry);
        if (approved && row.kind === "requestPO")
          await put(
            tx,
            "purchaseOrder",
            actor,
            {
              ...x,
              name: (
                await tx.product.findUniqueOrThrow({ where: { id: x.product } })
              ).name,
              reference: x.ref,
              received: 0,
              closed: false,
            },
            "purchaseOrder-" + hash(x.supplier + "|" + x.ref.toLowerCase()),
          );
        if (approved && row.kind === "adjustRequest")
          await movement(tx, x.product, x.warehouse, x.delta, actor, x.reason, {
            ref: x.ref,
            type: x.type,
          });
      } else if (kind === "vendorBill" || kind === "purchaseReturn") {
        const entry = str("entry");
        await tx.$queryRaw`SELECT id FROM "RecordEntry" WHERE id=${entry} FOR UPDATE`;
        const r = await tx.recordEntry.findUniqueOrThrow({
            where: { id: entry, kind: "receipt" },
          }),
          x = r.data as any;
        ensure(ref);
        if (kind === "vendorBill") {
          ensure(value === x.amount, "Invoice must match the accepted receipt");
          await put(
            tx,
            kind,
            actor,
            { ref, entry, supplier: x.supplier, amount: value },
            key,
          );
          await put(tx, "billed", actor, { ref }, "billed:" + entry);
        } else {
          const previous = await tx.recordEntry.findMany({
            where: {
              kind: "purchaseReturn",
              data: { path: ["entry"], equals: entry },
            },
          });
          ensure(
            note &&
              Number.isInteger(qty) &&
              qty > 0 &&
              qty + previous.reduce((s, r) => s + (r.data as any).qty, 0) <=
                x.qty,
            "Exceeds receipt quantity",
          );
          const amount = Math.round((x.amount * qty) / x.qty);
          await tx.$queryRaw`SELECT id FROM "RecordEntry" WHERE id=${x.supplier} FOR UPDATE`;
          const ledger = await tx.recordEntry.findMany({
            where: {
              kind: { in: ["supplierPayment", "supplierCredit", "receipt"] },
              data: { path: ["supplier"], equals: x.supplier },
            },
          });
          const due = ledger.reduce(
            (s, r) =>
              s + (r.kind === "receipt" ? 1 : -1) * (r.data as any).amount,
            (await get(tx, x.supplier)).opening,
          );
          ensure(due >= amount, "Return exceeds outstanding payable");
          const m = await movement(
            tx,
            x.product,
            x.warehouse,
            -qty,
            actor,
            note,
            { ref, type: "Purchase return", skip: true },
          );
          await put(
            tx,
            "supplierCredit",
            actor,
            {
              supplier: x.supplier,
              reference: ref,
              amount,
              method: "Purchase return",
            },
            "supplierCredit-" + hash(x.supplier + "|" + ref.toLowerCase()),
          );
          await put(tx, kind, actor, { ref, entry, qty, amount, note }, key);
          if (rules.enabled)
            await journal(
              tx,
              actor,
              key,
              ref,
              "Purchase return",
              {
                Payables: amount,
                Inventory: -m.value,
                Variance: m.value - amount,
              },
              x.supplier,
            );
        }
      } else if (kind === "trackUnit") {
        const code = str("serial").toUpperCase(),
          batch = str("batch"),
          expiry = str("expiry");
        ensure(
          ref &&
            code &&
            ["Serial", "IMEI", "Batch"].includes(d.type) &&
            Number.isInteger(qty) &&
            qty > 0 &&
            (d.type === "Batch" || qty === 1) &&
            (d.type !== "IMEI" || /^\d{15}$/.test(code)),
          "Check identifier and quantity",
        );
        await tx.$queryRaw`SELECT product FROM "Stock" WHERE product=${product} AND warehouse=${warehouse} FOR UPDATE`;
        const stock = await tx.stock.findUniqueOrThrow({
          where: { product_warehouse: { product, warehouse } },
        });
        const tracked = await tx.recordEntry.findMany({
          where: {
            kind: "trackUnit",
            data: { path: ["product"], equals: product },
          },
        });
        ensure(
          qty +
            tracked.reduce(
              (s, r) =>
                s +
                ((r.data as any).warehouse === warehouse
                  ? (r.data as any).qty
                  : 0),
              0,
            ) <=
            stock.qty,
          "Insufficient unassigned stock",
        );
        await put(
          tx,
          kind,
          actor,
          { ref, product, warehouse, code, batch, expiry, qty, type: d.type },
          "serial:" + hash(code),
        );
      } else if (kind === "releaseUnit" || kind === "deliveryDoc") {
        const sale = await tx.sale.findUniqueOrThrow({ where: { id: ref } });
        ensure(sale.status !== "Cancelled" && note);
        if (kind === "releaseUnit") {
          const unit = await tx.recordEntry.findUniqueOrThrow({
            where: { id: d.entry, kind: "trackUnit" },
          });
          const data = unit.data as any;
          const assigned = await tx.recordEntry.findMany({
            where: {
              kind: "issuedUnit",
              data: { path: ["invoice"], equals: ref },
            },
          });
          const used = assigned.reduce((n, r) => {
            const x = r.data as any;
            return (
              n +
              (x.product === data.product && x.warehouse === data.warehouse
                ? x.qty
                : 0)
            );
          }, 0);
          ensure(
            !data.expiry ||
              data.expiry >=
                new Date(Date.now() + 19800000).toISOString().slice(0, 10),
            "Expired identifier",
          );
          ensure(
            (sale.lines as any[]).some((l) =>
              l.picks.some(
                (p: any) =>
                  p.id === data.product &&
                  p.warehouse === data.warehouse &&
                  p.qty >= data.qty + used,
              ),
            ),
            "Item is not on this pick list",
          );
          await tx.recordEntry.update({
            where: { id: d.entry, kind: "trackUnit" },
            data: { kind: "issuedUnit", data: { ...data, invoice: ref } },
          });
          await put(
            tx,
            kind,
            actor,
            { ref, entry: d.entry, note },
            "issue:" + d.entry,
          );
        } else
          await put(
            tx,
            kind,
            actor,
            {
              ref,
              note,
              customer: sale.buyer,
              items: (sale.lines as any[]).map((l) => [l.id, l.qty]),
            },
            key,
          );
      }
      await put(tx, "audit", actor, { kind, id: ref || str("entry"), note });
    },
    { isolationLevel: "Serializable", timeout: 30000 },
  );
  return {};
}

export async function bookData(page: string) {
  const types: Record<string, string[]> = {
    accounts: ["account", "journal", "drawer", "collection", "return"],
    valuation: ["costMove", "costPool", "enrolled"],
    procurement: [
      "supplier",
      "purchaseOrder",
      "requestPO",
      "vendorBill",
      "vendorRate",
      "purchaseReturn",
      "receipt",
      "supplierPayment",
      "supplierCredit",
    ],
    documents: ["quoteDoc", "deliveryDoc"],
    traceability: ["trackUnit", "issuedUnit"],
    approvals: [
      "requestPO",
      "adjustRequest",
      "refundRequest",
      "discountRequest",
      "decision",
    ],
    automation: ["taskLog", "bankException", "verified"],
  };
  const entries = await db.recordEntry.findMany({
    where: { kind: { in: types[page] } },
    orderBy: { created: "desc" },
    ...(page === "automation" ? { take: 150 } : {}),
  });
  const people = ["documents", "accounts"].includes(page)
    ? await db.customer.findMany({
        where: { role: { notIn: ["Sales", "Admin"] } },
        select: {
          id: true,
          name: true,
          code: true,
          balance: true,
          credit: true,
        },
      })
    : [];
  const sales = ["accounts", "valuation"].includes(page)
    ? await db.sale.findMany({
        select: {
          id: true,
          status: true,
          created: true,
          channel: true,
          lines: true,
          paid: true,
          total: true,
          buyer: true,
        },
      })
    : [];
  const profit: any[] = [],
    reserved: any[] = [];
  const costs = new Map(
    entries
      .filter((r) => r.kind === "costMove")
      .map((r) => [(r.data as any).movement, (r.data as any).value]),
  );
  for (const sale of sales) {
    for (const l of sale.lines as any[]) {
      if (!["Delivered", "Cancelled"].includes(sale.status))
        for (const p of l.picks || [])
          reserved.push({
            Invoice: sale.id,
            Product: p.id,
            Warehouse: p.warehouse,
            Quantity: p.qty,
            Status: sale.status,
          });
      if (
        sale.status === "Delivered" &&
        l.picks?.length &&
        l.picks.every((p: any) => costs.has(p.movement))
      ) {
        const cost = l.picks.reduce(
          (s: number, p: any) => s + costs.get(p.movement),
          0,
        );
        const revenue = cents(l.netAmount) - (l.taxIncluded ? cents(l.tax) : 0);
        profit.push({
          Invoice: sale.id,
          Product: l.id,
          Qty: l.qty,
          Revenue: revenue / 100,
          Cost: cost / 100,
          Gross: (revenue - cost) / 100,
        });
      }
    }
  }
  return {
    entries: entries.map(({ id, actor, kind, data, created }) => ({
      id,
      actor,
      kind,
      created,
      x:
        kind === "return"
          ? {
              ref: (data as any).id,
              amount: (data as any).amount,
              status: (data as any).status,
            }
          : data,
    })),
    people,
    chart,
    profit,
    reserved,
    sales: sales.map(({ lines, ...s }) => s),
  };
}
