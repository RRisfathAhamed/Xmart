import { movement } from "./books";
import { postPoints } from "./operations";
import { db } from "./db";
let running = false;
export async function pollDeadlines() {
  if (running) return;
  running = true;
  try {
    const requested = await db.recordEntry.findMany({
      where: {
        kind: "return",
        data: { path: ["status"], equals: "Requested" },
      },
    });
    for (const r of requested) {
      const data = r.data as any;
      if (!data.handedAt) continue;
      const elapsed = Date.now() - Date.parse(data.handedAt);
      if (elapsed >= 3 * 86400000)
        await db.$transaction(async (tx) => {
          const result = await tx.recordEntry.updateMany({
            where: {
              id: r.id,
              data: { path: ["status"], equals: "Requested" },
            },
            data: {
              data: {
                ...data,
                status: "Rejected",
                notes: "No tracking within three days of handover",
              },
            },
          });
          if (result.count)
            await tx.recordEntry.create({
              data: {
                actor: r.actor,
                kind: "notice",
                data: {
                  text: "Return rejected · tracking deadline missed",
                  href: "/account/returns",
                },
              },
            });
        });
      else if (elapsed >= 2 * 86400000)
        await db.recordEntry.createMany({
          skipDuplicates: true,
          data: [
            {
              id: "remind-" + r.id,
              actor: r.actor,
              kind: "notice",
              data: {
                text: "Add return tracking today to avoid rejection.",
                href: "/account/returns",
              },
            },
          ],
        });
    }
    const pending = await db.sale.findMany({
      where: { paid: false, status: "Payment pending", channel: "Web" },
    });
    for (const order of pending) {
      const info = order.info as any;
      const expiry = Date.parse(info.reserveUntil);
      if (info.payment === "PayHere" && expiry <= Date.now()) {
        await db.$transaction(async (tx) => {
          const change = await tx.sale.updateMany({
            where: { id: order.id, status: "Payment pending", paid: false },
            data: { status: "Cancelled" },
          });
          if (!change.count) return;
          await postPoints(
            tx,
            order.buyer,
            order.id,
            "cancelled",
            info.redeemed,
            0,
          );
          for (const line of order.lines as any[])
            for (const pick of line.picks) {
              await movement(
                tx,
                pick.id,
                pick.warehouse,
                pick.qty,
                0,
                "Reservation expired " + order.id,
                {
                  ref: order.id,
                  type: "Reservation release",
                  source: pick.movement,
                  contra: pick.movement ? "Reserved" : "Variance",
                },
              );
            }
          await tx.recordEntry.createMany({
            data: [
              {
                kind: "audit",
                actor: 0,
                data: {
                  id: order.id,
                  status: "Cancelled",
                  reason: "Card reservation expired",
                },
              },
              {
                kind: "notice",
                actor: order.buyer,
                data: {
                  text:
                    "Card reservation expired · " +
                    order.id +
                    ". Please reorder if you still need these items.",
                  href: "/account/orders",
                },
              },
            ],
          });
        });
      }
      if (
        info.payment === "Bank Transfer" &&
        Date.now() - +order.created > 2 * 86400000
      ) {
        const overdue = Date.now() - +order.created > 3 * 86400000;
        await db.recordEntry.createMany({
          skipDuplicates: true,
          data: [
            {
              id: "payment-reminder-" + order.id,
              actor: order.buyer,
              kind: "notice",
              data: {
                text:
                  "Bank transfer awaiting confirmation · " +
                  order.id +
                  ". Contact us if you need help.",
                href: "/account/orders",
              },
            },
            ...(overdue
              ? [
                  {
                    id: "overdue-" + order.id,
                    actor: 0,
                    kind: "audit",
                    data: { id: order.id, status: "Bank transfer overdue" },
                  },
                ]
              : []),
          ],
        });
      }
    }
  } catch (e) {
    console.error(
      "Could not reconcile payment deadlines",
      e instanceof Error ? e.name : "unknown",
    );
  } finally {
    running = false;
  }
}
