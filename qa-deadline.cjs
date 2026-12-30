const { PrismaClient } = require("@prisma/client"),
  assert = require("node:assert/strict");
if (!process.env.DATABASE_URL.endsWith("?schema=qa"))
  throw Error("QA schema required");
const db = new PrismaClient();
(async () => {
  const item = "DEADLINE" + Date.now(),
    seller = await db.customer.findFirstOrThrow({
      where: { role: "Retail", email: { endsWith: "@example.test" } },
    });
  await db.product.create({
    data: {
      id: item,
      name: item,
      brand: "QA",
      category: "QA",
      image: "/iphone.webp",
      details: "test",
      price: 500,
      cost: 250,
      trade: 400,
      barcode: item,
      inventory: { create: { warehouse: "QA", qty: 0 } },
    },
  });
  const order = await db.sale.create({
    data: {
      channel: "Web",
      buyer: seller.id,
      status: "Payment pending",
      total: 500,
      lines: [
        {
          id: item,
          name: item,
          qty: 1,
          unit: 500,
          warranty: 7,
          picks: [{ warehouse: "QA", id: item, qty: 1 }],
        },
      ],
      info: {
        config: { name: "QA" },
        payment: "PayHere",
        delivery: "Pickup",
        redeemed: 4,
        reserveUntil: new Date(Date.now() - 60000).toISOString(),
      },
    },
  });
  const request = async (days) =>
    db.recordEntry.create({
      data: {
        kind: "return",
        actor: seller.id,
        data: {
          id: order.id,
          item,
          qty: 1,
          status: "Requested",
          handedAt: new Date(Date.now() - days * 86400000).toISOString(),
        },
      },
    });
  const early = await request(2.2),
    late = await request(3.2);
  await db.recordEntry.create({
    data: {
      kind: "points",
      id: "points-redeemed-" + order.id,
      actor: seller.id,
      data: { order: order.id, reason: "redeemed", delta: -4 },
    },
  });

  for (let i = 0; i < 65; i++) {
    const current = await db.sale.findUniqueOrThrow({
      where: { id: order.id },
    });
    const expired = await db.recordEntry.findUniqueOrThrow({
      where: { id: late.id },
    });
    const reminder = await db.recordEntry.findUnique({
      where: { id: "remind-" + early.id },
    });
    if (
      current.status === "Cancelled" &&
      expired.data.status === "Rejected" &&
      reminder
    ) {
      assert.equal(reminder.actor, seller.id);
      assert.equal(
        (await db.recordEntry.findUniqueOrThrow({ where: { id: early.id } }))
          .data.status,
        "Requested",
      );
      assert.equal(
        (
          await db.recordEntry.findUniqueOrThrow({
            where: { id: "points-cancelled-" + order.id },
          })
        ).data.delta,
        4,
      );
      console.log(
        "Return handover reminder, expiry rejection and restored reward points passed",
      );
      assert.equal(
        (await db.stock.findFirstOrThrow({ where: { product: item } })).qty,
        1,
      );
      assert.equal(await db.movement.count({ where: { product: item } }), 1);
      console.log(
        "Expired card reservation automatically cancelled and one physical unit restored",
      );
      return;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw Error("Deadline worker did not process expired card");
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
