import { db } from "../db";
import { signature, configured, merchant } from "../gateway";
import { salePosting } from "../books";
export async function POST(req: Request) {
  if (!configured) return new Response(null, { status: 404 });
  const d = Object.fromEntries(await req.formData()) as Record<string, string>;
  if (
    d.merchant_id !== merchant ||
    d.payhere_currency !== "LKR" ||
    !d.order_id ||
    !d.payment_id ||
    signature(d.order_id, d.payhere_amount, d.status_code) !== d.md5sig
  )
    return new Response(null, { status: 400 });
  const o = await db.sale.findUnique({ where: { id: d.order_id } });
  if (
    !o ||
    o.total.toFixed(2) !== d.payhere_amount ||
    (o.info as any).payment !== "PayHere"
  )
    return new Response(null, { status: 400 });
  if (d.status_code === "2")
    await db.$transaction(async (tx) => {
      const result = await tx.sale.updateMany({
        where: { id: o.id, paid: false, status: "Payment pending" },
        data: { paid: true, status: "Placed" },
      });
      if (result.count) {
        await salePosting(tx, { ...o, paid: true, status: "Placed" }, o.buyer);
        await tx.recordEntry.create({
          data: {
            actor: o.buyer,
            kind: "audit",
            data: {
              id: o.id,
              status: "Card payment received",
              reference: d.payment_id,
            },
          },
        });
      } else if (
        (await tx.sale.findUnique({ where: { id: o.id } }))?.status ===
        "Cancelled"
      )
        await tx.recordEntry.upsert({
          where: { id: "late-" + o.id },
          create: {
            id: "late-" + o.id,
            actor: o.buyer,
            kind: "audit",
            data: {
              id: o.id,
              status: "Late payment — reconcile",
              reference: d.payment_id,
            },
          },
          update: {},
        });
    });
  return new Response("OK");
}
