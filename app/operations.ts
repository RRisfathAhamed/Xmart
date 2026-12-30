import { policy, costMove, supplierPosting, journal } from "./books";
import { Prisma } from "@prisma/client";
import { db, hash } from "./db";
import { grants, checkGrants } from "./access";
type Tx = Prisma.TransactionClient;
function requireValue(ok: unknown, error = "Check the details") {
  if (!ok) throw Error(error);
}
const amount = (v: any) => {
  const n = Number(v);
  requireValue(
    n >= 0 &&
      Number.isSafeInteger(Math.round(n * 100)) &&
      Math.abs(n * 100 - Math.round(n * 100)) < 0.00001,
    "Enter a non-negative amount with up to two decimal places",
  );
  return Math.round(n * 100);
};
const text = (v: any) => {
  requireValue(
    typeof v === "string" && v.trim().length > 0 && v.length <= 200,
    "Enter all required details",
  );
  return v.trim();
};
const units = (v: any) => {
  requireValue(
    Number.isSafeInteger(+v) && +v > 0 && +v <= 100000,
    "Enter a valid quantity",
  );
  return Number(v);
};
export const supplierKinds = [
  "supplier",
  "purchaseOrder",
  "receipt",
  "supplierPayment",
  "supplierCredit",
  "closePurchase",
];
export async function operate(kind: string, d: any, actor: number) {
  await db.$transaction(async (tx) => {
    async function add(kind: string, data: any, id?: string) {
      return tx.recordEntry.create({ data: { kind, data, actor, id } });
    }
    async function lock(id: string, kind: string) {
      await tx.$queryRaw`SELECT id FROM "RecordEntry" WHERE id=${id} FOR UPDATE`;
      return (await tx.recordEntry.findFirstOrThrow({ where: { id, kind } }))
        .data as any;
    }
    const selected = () =>
      Object.keys(grants).filter((k) => d["grant_" + k] === "on");
    if (kind === "deskRole" || kind === "removeRole") {
      const id = d.id ? text(d.id) : "role:" + crypto.randomUUID();
      if (d.id) await lock(id, "deskRole");
      const members = await tx.customer.findMany({
        where: { role: "Sales", profile: { path: ["roleId"], equals: id } },
        select: { id: true },
      });
      if (kind === "removeRole") {
        requireValue(
          d.id && members.length === 0,
          "Reassign staff before deleting this role",
        );
        await tx.recordEntry.delete({ where: { id } });
        await add("audit", { kind, id });
        return;
      }
      const name = text(d.name).replace(/\s+/g, " "),
        permissions = selected();
      requireValue(
        name.length <= 45 &&
          !/^(admin|administrator|sales|salesman|retail|wholesale|customer|dealer|individual)$/i.test(
            name,
          ),
        "Choose a unique role name up to 45 characters",
      );
      checkGrants(permissions);
      const roles = await tx.recordEntry.findMany({
        where: { kind: "deskRole" },
      });
      requireValue(
        !roles.some(
          (r) =>
            r.id !== id &&
            (r.data as any).name.toLowerCase() === name.toLowerCase(),
        ),
        "Role name already exists",
      );
      if (d.id)
        await tx.recordEntry.update({
          where: { id },
          data: { data: { name, permissions } },
        });
      else await add("deskRole", { name, permissions }, id);
      await tx.session.deleteMany({
        where: { user: { in: members.map((m) => m.id) } },
      });
      await add("audit", { kind, id, name, permissions });
      return;
    }
    if (kind === "permissions") {
      const id = units(d.id);
      const roleId = d.roleId ? text(d.roleId) : "";
      if (roleId) await lock(roleId, "deskRole");
      const user = await tx.customer.findFirstOrThrow({
        where: { id, role: "Sales" },
      });
      const permissions = selected();
      if (!d.disabled && !roleId) checkGrants(permissions);
      const profile: any = {
        ...(user.profile as object),
        disabled: !!d.disabled,
      };
      delete profile.roleName;
      if (roleId) {
        profile.roleId = roleId;
        delete profile.permissions;
      } else {
        delete profile.roleId;
        profile.permissions = permissions;
      }
      await tx.customer.update({
        where: { id },
        data: { profile, sessions: { deleteMany: {} } },
      });
      await add("audit", {
        kind,
        id,
        roleId,
        permissions,
        disabled: profile.disabled,
      });
      return;
    }
    if (kind === "supplier") {
      const name = text(d.name);
      if ((await policy(tx)).enabled && amount(d.opening || 0))
        await journal(
          tx,
          actor,
          "supplierOpen:" + name,
          name,
          "Supplier opening",
          { Opening: amount(d.opening), Payables: -amount(d.opening) },
          name,
        );
      await add(
        kind,
        {
          name,
          contact: text(d.contact),
          opening: amount(d.opening || 0),
          terms: units(d.terms || 30),
        },
        "supplier-" + hash(name.toLowerCase()),
      );
      await add("audit", { kind, name });
      return;
    }
    const supplier = text(d.supplier),
      account = await lock(supplier, "supplier");
    const reference = text(d.reference);
    const key = kind + "-" + hash(supplier + "|" + reference.toLowerCase());
    if (kind === "purchaseOrder") {
      requireValue(
        !(await policy(tx)).approvals,
        "Submit a purchase requisition for approval.",
      );
      const item = await tx.product.findUniqueOrThrow({
        where: { id: text(d.product) },
      });
      const qty = units(d.qty),
        unit = amount(d.unit);
      requireValue(unit > 0 && Number.isSafeInteger(qty * unit));
      await add(
        kind,
        {
          supplier,
          reference,
          product: item.id,
          name: item.name,
          warehouse: text(d.warehouse),
          qty,
          unit,
          received: 0,
          closed: false,
        },
        key,
      );
    } else if (kind === "receipt" || kind === "closePurchase") {
      const order = text(d.order),
        po = await lock(order, "purchaseOrder");
      requireValue(
        po.supplier === supplier && !po.closed,
        "Order already closed",
      );
      if (kind === "closePurchase") {
        await add(
          kind,
          { supplier, order, reference, reason: text(d.reason) },
          key,
        );
        po.closed = true;
      } else {
        const qty = units(d.qty);
        requireValue(
          po.received + qty <= po.qty,
          "Quantity exceeds the unreceived balance",
        );
        const product = po.product,
          warehouse = po.warehouse;
        const row = await tx.stock.upsert({
          where: { product_warehouse: { product, warehouse } },
          create: { product, warehouse, qty },
          update: { qty: { increment: qty } },
        });
        const receiptMove = await tx.movement.create({
          data: {
            actor,
            product,
            warehouse,
            before: row.qty - qty,
            after: row.qty,
            reason: "Goods receipt " + reference + " / " + po.reference,
          },
        });
        await costMove(tx, receiptMove, {
          ref: reference,
          type: "Purchase receipt",
          unit: po.unit,
          contra: "Payables",
          party: supplier,
        });
        await add(
          kind,
          {
            supplier,
            reference,
            order,
            product,
            warehouse,
            qty,
            amount: po.unit * qty,
            due: new Date(Date.now() + account.terms * 86400000).toISOString(),
          },
          key,
        );
        po.received += qty;
        po.closed = po.received === po.qty;
      }
      await tx.recordEntry.update({ where: { id: order }, data: { data: po } });
    } else {
      const entries = await tx.recordEntry.findMany({
        where: {
          kind: { in: ["receipt", "supplierPayment", "supplierCredit"] },
          data: { path: ["supplier"], equals: supplier },
        },
      });
      const balance = entries.reduce(
        (s, r) => s + (r.kind === "receipt" ? 1 : -1) * (r.data as any).amount,
        account.opening,
      );
      const value = amount(d.amount);
      requireValue(
        value > 0 && value <= balance,
        "Amount exceeds outstanding balance",
      );
      await add(
        kind,
        { supplier, reference, amount: value, method: text(d.method) },
        key,
      );
      await supplierPosting(
        tx,
        actor,
        kind,
        key,
        reference,
        supplier,
        value,
        d.method,
      );
    }
    await add("audit", { kind, reference, supplier });
  });
}
export async function points(tx: Tx, buyer: number) {
  const [row] = await tx.$queryRaw<
    { balance: bigint }[]
  >`SELECT coalesce(sum((data->>'delta')::int),0)::bigint balance FROM "RecordEntry" WHERE actor=${buyer} AND kind='points'`;
  return Number(row.balance);
}
export async function postPoints(
  tx: Tx,
  buyer: number,
  order: string,
  reason: string,
  delta: number,
  actor: number,
) {
  if (!delta) return;
  await tx.recordEntry.create({
    data: {
      kind: "points",
      id: "points-" + reason + "-" + order,
      actor: buyer,
      data: { order, reason, delta, operator: actor },
    },
  });
}
export async function rewardReturn(
  tx: Tx,
  sale: any,
  line: any,
  qty: number,
  reference: string,
) {
  const info = sale.info;
  if (!info.earned && !info.redeemed) return;
  const previous = await tx.recordEntry.findMany({
    where: { actor: sale.buyer, kind: "return" },
  });
  const accepted = previous
    .map((r) => r.data as any)
    .filter((r) => r.id === sale.id && r.amount != null);
  const value = (l: any, n: number) =>
    Math.round(((l.unit * l.qty - l.discount) * 100 * n) / l.qty);
  const base = Math.round((info.subtotal - info.discount) * 100);
  if (!base) return;
  const prior = accepted.reduce(
    (a, r) =>
      a +
      value(
        sale.lines.find((l: any) => l.id === r.item),
        r.qty,
      ),
    0,
  );
  const adjustment = (n: number) =>
    Math.floor((n * Math.min(base, prior + value(line, qty))) / base) -
    Math.floor((n * prior) / base);
  await postPoints(
    tx,
    sale.buyer,
    sale.id,
    "return-" + reference,
    adjustment(info.redeemed) - adjustment(info.earned),
    sale.buyer,
  );
}
