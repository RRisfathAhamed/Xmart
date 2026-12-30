const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { PrismaClient } = require("@prisma/client"),
  crypto = require("node:crypto");
if (!process.env.DATABASE_URL.endsWith("?schema=qa")) throw Error("QA only");
const db = new PrismaClient(),
  base = "http://127.0.0.1:3018",
  tag = Date.now().toString(),
  md5 = (x) => crypto.createHash("md5").update(x).digest("hex").toUpperCase();
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const source = await db.customer.findFirstOrThrow({
      where: { email: { startsWith: "qa1", endsWith: "@example.test" } },
    });
    const template = await db.sale.findFirstOrThrow({
      where: { channel: "Web", status: "Delivered" },
      orderBy: { created: "desc" },
    });
    async function fixture(i, role) {
      const customer = await db.customer.create({
        data: {
          email: "audit" + i + tag + "@example.test",
          phone: "+94" + i + tag.slice(-8),
          role,
          code: "TEST" + i + tag,
          hash: source.hash,
          profile: source.profile,
          name: "QA " + i + tag,
        },
      });
      const p = await b.newPage({ viewport: { width: 390, height: 844 } });
      p.setDefaultTimeout(7000);
      await p.goto(base + (role === "Sales" ? "/pos" : "/login"));
      await p.fill("[name=email]", customer.email);
      await p.fill("[name=password]", "testing12345");
      await Promise.all([
        p.waitForEvent("load"),
        p.locator("form .solid").click(),
      ]);
      return { customer, p };
    }
    const retail = await fixture(2, "Retail"),
      staff = await Promise.all([fixture(3, "Sales"), fixture(4, "Sales")]);
    const threshold = (
      await db.recordEntry.findUniqueOrThrow({ where: { id: "settings" } })
    ).data.upgrade;
    const create = (amt, status = "Packed", payment = "COD") =>
      db.sale.create({
        data: {
          channel: "Web",
          buyer: retail.customer.id,
          info: {
            ...template.info,
            delivery: "Pickup",
            payment,
            subtotal: amt,
            discount: 0,
            coupon: 0,
            total: amt,
          },
          lines: [
            {
              id: "audit",
              name: "QA fixture",
              unit: amt,
              qty: 1,
              warranty: 7,
              picks: [],
            },
          ],
          total: amt,
          status,
        },
      });
    const race = await create(threshold, "Placed");
    const visit = async (p, url) => {
      await p.goto(base + url);
      await p.waitForTimeout(330);
    };
    const button = (p, sale, label) =>
      p
        .locator('[id="order-' + sale.id + '"]')
        .getByRole("button", { name: label, exact: true });
    await Promise.all(staff.map(({ p }) => visit(p, "/pos/orders")));
    await Promise.all(
      staff.map(({ p }) => button(p, race, "Confirmed").click()),
    );
    await new Promise((r) => setTimeout(r, 1200));
    const claimed = await db.sale.findUniqueOrThrow({ where: { id: race.id } });
    assert.equal(claimed.status, "Confirmed");
    assert.equal(
      await db.recordEntry.count({
        where: {
          kind: "audit",
          AND: [
            { data: { path: ["id"], equals: race.id } },
            { data: { path: ["status"], equals: "Confirmed" } },
          ],
        },
      }),
      1,
    );
    const owner = staff.find((s) => s.customer.id === claimed.agent).p;
    const loser = staff.find((s) => s.customer.id !== claimed.agent).p;
    await visit(loser, "/pos/orders");
    const attempt = button(loser, race, "Picking");
    if (await attempt.isEnabled()) {
      await attempt.click();
      await loser.locator(".toast").waitFor();
    }
    assert.equal(
      (await db.sale.findUniqueOrThrow({ where: { id: race.id } })).status,
      "Confirmed",
    );
    console.log(
      "Two different salesperson logins, single approval and lock passed",
    );
    await db.recordEntry.create({
      data: {
        actor: retail.customer.id,
        kind: "return",
        data: { id: race.id, status: "Credit", amount: 100 },
      },
    });
    async function progress(sale, status) {
      await visit(owner, "/pos/orders");
      await Promise.all([
        owner.waitForEvent("load"),
        button(owner, sale, status).click(),
      ]);
      assert.equal(
        (await db.sale.findUniqueOrThrow({ where: { id: sale.id } })).status,
        status,
      );
    }
    for (const s of ["Picking", "Packed", "Delivered"]) await progress(race, s);
    const buyer = () =>
      db.customer.findUniqueOrThrow({ where: { id: retail.customer.id } });
    assert.equal((await buyer()).role, "Retail");
    await progress(await create(100), "Delivered");
    const upgraded = await buyer();
    assert.equal(upgraded.role, "Wholesale");
    assert.match(upgraded.code, /^WH\d+$/);
    assert.equal(upgraded.alias, retail.customer.code);
    assert.equal(+upgraded.credit, 0);
    await visit(retail.p, "/account/notifications");
    assert.equal(
      await retail.p.getByText(/qualified for wholesale/).count(),
      0,
    );
    await visit(retail.p, "/account/wholesale");
    await retail.p.getByText(/qualified for wholesale/).waitFor();
    console.log(
      "Automatic trade upgrade after returns, alias, unchanged credit, notification passed",
      threshold,
    );
    const card = await create(1200, "Payment pending", "PayHere");
    const data = {
      merchant_id: "local-qa",
      order_id: card.id,
      payment_id: "test-" + tag,
      payhere_currency: "LKR",
      payhere_amount: "1200.00",
      status_code: "2",
    };
    const callback = () =>
      fetch(base + "/payhere", {
        method: "POST",
        body: new URLSearchParams(data),
      });
    assert.equal((await callback()).status, 400);
    data.md5sig = md5(
      data.merchant_id + card.id + "1200.00LKR2" + md5("local-qa-secret"),
    );
    const responses = await Promise.all([callback(), callback()]);
    assert.ok(responses.every((r) => r.ok));
    assert.equal(
      await db.recordEntry.count({
        where: {
          kind: "audit",
          data: { path: ["reference"], equals: data.payment_id },
        },
      }),
      1,
    );
    console.log(
      "Invalid and duplicate simulated payment callback checks passed",
    );
    const codeA = "QAA" + tag,
      codeB = "QAB" + tag;
    for (const id of [codeA, codeB])
      await db.product.create({
        data: {
          id,
          name: id,
          details: "QA",
          image: "/iphone.webp",
          brand: "QA",
          category: "Phone Displays",
          group: "qa" + tag,
          barcode: id,
          price: 1250,
          trade: id === codeA ? 950 : 650,
          cost: 351,
          inventory: { create: { warehouse: "QA", qty: id === codeA ? 0 : 1 } },
        },
      });
    const inventory = async () =>
      db.stock.findUniqueOrThrow({
        where: { product_warehouse: { product: codeB, warehouse: "QA" } },
      });
    const products = await (
      await fetch(base + "/catalog?id=" + codeA + "&id=" + codeB)
    ).json();
    assert.equal(products.items.length, 2);
    for (const p of products.items) {
      assert.equal(p.price, 1250);
      assert.equal(p.stock, 1);
      assert.ok(!("cost" in p || "trade" in p));
    }
    const shopper = retail.p;
    await visit(shopper, "/product/" + codeA);
    await shopper.locator(".buy .solid").click();
    await visit(shopper, "/product/" + codeB);
    await shopper.locator(".buy .solid:disabled").waitFor();
    // Restore a stale two-SKU basket to exercise the server quote guard too.
    await shopper.evaluate(
      ({ id, codeA, codeB }) => {
        localStorage.setItem(
          "cart-" + id,
          JSON.stringify({ [codeA]: 1, [codeB]: 1 }),
        );
      },
      { id: retail.customer.id, codeA, codeB },
    );
    const place = async () => {
      await visit(shopper, "/checkout");
      for (let i = 0; i < 4; i++)
        await shopper
          .getByRole("button", { name: "Continue", exact: true })
          .click();
      await shopper.locator("#bill input[type=checkbox]").check();
      await shopper.getByRole("button", { name: "Place order" }).click();
    };
    await visit(shopper, "/checkout");
    await shopper
      .getByText(/insufficient stock/i)
      .first()
      .waitFor();
    assert.ok(
      await shopper
        .getByRole("button", { name: "Continue", exact: true })
        .isDisabled(),
    );
    assert.equal((await inventory()).qty, 1);
    await visit(shopper, "/cart");
    shopper.once("dialog", (d) => d.accept());
    await shopper
      .locator(".cartline")
      .filter({ hasText: codeB })
      .getByLabel("Remove", { exact: true })
      .click();
    await shopper
      .locator(".cartline")
      .filter({ hasText: codeB })
      .waitFor({ state: "detached" });
    await place();
    await shopper.waitForURL("**/invoice/*");
    const sold = await db.sale.findUniqueOrThrow({
      where: { id: new URL(shopper.url()).pathname.split("/").pop() },
    });
    assert.equal(sold.lines[0].id, codeA);
    assert.equal(sold.lines[0].unit, 950);
    assert.equal(sold.lines[0].picks[0].id, codeB);
    assert.equal((await inventory()).qty, 0);
    await visit(owner, "/pos/orders");
    owner.once("dialog", (d) => d.accept());
    await Promise.all([
      owner.waitForEvent("load"),
      button(owner, sold, "Cancel").click(),
    ]);
    assert.equal((await inventory()).qty, 1);
    console.log(
      "Role-specific prices, shared stock rollback, compatible pick, original selling price and cancellation restore passed",
    );
  } finally {
    await b.close();
    await db.$disconnect();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
