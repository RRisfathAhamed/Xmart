const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const root = "http://127.0.0.1:3019",
  tag = String(Date.now()).slice(-8),
  product = "QA" + tag;
async function run() {
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  const page = async () => {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(18000);
    p.on("pageerror", (e) => console.log(e.message.slice(0, 140)));
    return p;
  };
  const visit = async (p, s) => {
    const r = await p.goto(root + s);
    assert.equal(r.status(), 200);
    await p.waitForTimeout(200);
  };
  const fields = async (p, obj) => {
    for (const [key, val] of Object.entries(obj)) {
      let f = p.locator('[name="' + key + '"]').first();
      if (key === "file") await f.setInputFiles(val);
      else if ((await f.evaluate((x) => x.tagName)) === "SELECT")
        await f.selectOption(val);
      else await f.fill(String(val));
    }
  };
  const submit = async (p, name) => {
    const b = p.getByRole("button", { name, exact: true }).first();
    await Promise.all([p.waitForEvent("load"), b.click()]);
    await p.waitForTimeout(180);
  };
  const login = async (p) => {
    await visit(p, "/admin/login");
    await fields(p, {
      email: "admin@xmart.local",
      password: process.env.ADMIN_PASSWORD,
    });
    await submit(p, "Sign In");
    assert.ok(p.url().endsWith("/admin"));
  };
  const { PrismaClient } = require("@prisma/client"),
    db = new PrismaClient();
  const a = await page(),
    u = await page(),
    s = await page();
  const prev = await db.recordEntry.findUniqueOrThrow({
    where: { id: "settings" },
  });
  try {
    await login(a);

    const tracking = await db.recordEntry.findFirstOrThrow({
      where: {
        id: { startsWith: "tracking-" },
        data: { path: ["tracking"], string_starts_with: "QA" },
      },
      orderBy: { created: "desc" },
    });
    await visit(a, "/invoice/" + tracking.id.slice(9) + "?label=1");
    await a.locator(".trackingLabel img").evaluate((img) => img.decode());
    await a.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      path: "output/invoices/XMART-Courier.pdf",
    });
    assert.ok(
      await a
        .locator(".waybill")
        .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    );
    console.log("Courier PDF", tracking.data.tracking);
    const orders = await db.sale.findMany({
      where: { channel: "POS" },
      orderBy: { created: "desc" },
    });
    const verify = require("./verify-a5.cjs");
    for (const count of [1, 9, 17]) {
      const sale = orders.find((o) => o.lines.length === count);
      await visit(a, "/invoice/" + sale.id + "?success=1");
      await verify(a, count, sale.lines);
      assert.equal(
        await a
          .locator(".xmPreview .xmRow")
          .getByText(/warranty/i)
          .count(),
        0,
      );
      assert.equal(await a.locator(".xmPreview .xmMethods img").count(), 1);
      if (count === 17)
        await a.pdf({
          preferCSSPageSize: true,
          printBackground: true,
          path: "output/invoices/XMART-A5-17.pdf",
        });
      await a.locator(".invoice select").selectOption("80mm");
      await a.locator(".rollQr img").waitFor();
      await a.waitForTimeout(400);
      assert.doesNotMatch(
        await a.locator(".receipt.thermal").innerText(),
        /[a-z]/,
      );
      assert.equal(
        await a
          .locator(".rollItem")
          .getByText(/warranty/i)
          .count(),
        0,
      );
      assert.equal(await a.locator(".rollQr").count(), 1);
      await a.pdf({
        preferCSSPageSize: true,
        printBackground: true,
        path: "output/invoices/XMART-80mm-" + count + ".pdf",
      });
      assert.equal(
        (
          (await a.pdf({ preferCSSPageSize: true }))
            .toString("latin1")
            .match(/\/Type\s*\/Page\b/g) || []
        ).length,
        1,
      );
    }
    const source = orders.find((o) => o.lines.length === 17);
    for (const count of [7, 8, 10, 11, 12, 13, 34, 47, 60]) {
      const lines = Array.from({ length: count }, (_, i) => ({
        ...source.lines[i % 17],
        details:
          count === 47 && i % 2
            ? "Wrapped description for print layout testing. ".repeat(3)
            : "",
      }));
      const subtotal =
        lines.reduce((n, l) => n + Math.round(l.unit * 100) * l.qty, 0) / 100;
      const sale = await db.sale.create({
        data: {
          buyer: source.buyer,
          status: "Delivered",
          paid: true,
          channel: "POS",
          total: subtotal - 10,
          info: {
            ...source.info,
            subtotal,
            discount: 7.75,
            coupon: 2.25,
            total: subtotal - 10,
          },
          lines,
        },
      });
      try {
        await visit(a, "/invoice/" + sale.id);
        const pages = await verify(a, count, lines);
        assert.match(
          await a.locator(".xmPreview .xmSummary").innerText(),
          /7\.75/,
        );
        assert.match(
          await a.locator(".xmPreview .xmSummary").innerText(),
          /2\.25/,
        );
        if (count === 47) assert.ok(pages >= 4);
      } finally {
        await db.sale.delete({ where: { id: sale.id } });
      }
    }
  } catch (e) {
    console.log(
      a.url(),
      await a
        .locator("input:invalid,select:invalid")
        .evaluateAll((list) => list.map((x) => [x.name, x.validationMessage])),
      await a.locator(".error").allTextContents(),
      await a.locator(".toast").allTextContents(),
      u.url(),
      (await u.locator("body").innerText()).slice(-650),
    );
    throw e;
  } finally {
    await db.$disconnect();
    await browser.close();
  }
}
if (!process.env.DATABASE_URL.endsWith("?schema=qa")) throw Error("QA only");
run().catch((e) => {
  console.error(e);
  process.exit(1);
});
