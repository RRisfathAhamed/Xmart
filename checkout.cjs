const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const root = "http://127.0.0.1:3018",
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

    const src = await db.customer.findFirstOrThrow({
      where: { email: { startsWith: "qa1", endsWith: "@example.test" } },
    });
    const buyer = await db.customer.create({
      data: {
        name: "QA Checkout",
        role: "Retail",
        email: "buyer" + tag + "@example.test",
        phone: "+949" + tag,
        code: "T" + product,
        hash: src.hash,
        profile: {
          ...src.profile,
          city: "Colombo",
          district: "Colombo",
          postal: "01000",
          address: "QA Street",
        },
      },
    });
    await db.product.create({
      data: {
        id: product,
        name: product,
        details: "Test",
        image: "/iphone.webp",
        brand: product,
        category: "Mobile Phones",
        barcode: product,
        price: 1000,
        trade: 800,
        cost: 500,
        warranty: 7,
        inventory: { create: { warehouse: "QA", qty: 2 } },
      },
    });
    await visit(a, "/admin/brands");
    await a.locator(".directory summary").first().click();
    assert.equal(
      await a
        .locator(".directory input[type=file]")
        .first()
        .evaluate((el) => el.required),
      true,
    );
    await fields(a, { name: product, file: "public/phone0.webp" });
    await submit(a, "Add brand");
    await visit(u, "/brands");
    assert.equal(await u.locator(".scrollMode").count(), 0);
    assert.equal(
      await u.evaluate(
        () => getComputedStyle(document.documentElement).scrollBehavior,
      ),
      "smooth",
    );
    await u.locator('img[alt="' + product + '"]').waitFor();
    await visit(a, "/admin/couriers");
    await a.locator(".directory summary").first().click();
    await fields(a, {
      name: product,
      charge: 725.5,
      tracking: "https://example.test/track/{tracking}",
      file: "public/phone0.webp",
    });
    await submit(a, "Add courier");
    await visit(u, "/product/" + product);
    assert.equal(await u.locator(".coverage").count(), 0);
    await visit(a, "/admin/product?id=" + product);
    assert.equal(await a.locator("select[name=brand]").inputValue(), product);
    await a.locator("[name=allowExtension]").check();
    await submit(a, "Save product");
    console.log("Brand, courier and warranty opt-in saved");
    await visit(a, "/admin/settings");
    await a.locator(".bankSettings > summary").click();
    await fields(
      a.locator(".bankSettings form").filter({ hasText: "Add bank account" }),
      {
        bankName: product,
        accountName: "Test Only",
        accountNumber: "000012345",
        file: "public/phone0.webp",
      },
    );
    await submit(a, "Add bank account");
    await a
      .locator(".methodSettings fieldset")
      .first()
      .locator("input[type=checkbox]")
      .first()
      .uncheck();
    await a
      .locator(".methodSettings fieldset")
      .last()
      .locator("input[type=checkbox]")
      .last()
      .uncheck();
    await submit(a, "Save settings");
    await visit(u, "/login");
    await fields(u, { email: buyer.email, password: "testing12345" });
    await submit(u, "Sign In");
    await visit(u, "/account/edit");
    await u
      .locator(".assetPicker input[type=file]")
      .setInputFiles("public/phone0.webp");
    await submit(u, "Save changes");
    await u.locator(".photoLink img").waitFor();
    console.log("Profile image passed");
    await visit(u, "/product/" + product);
    await u.locator(".coverage input").check();
    assert.match(await u.locator(".productInfo").innerText(), /1,300/);
    await u.locator(".buy .solid").click();
    await visit(u, "/checkout");
    const next = () =>
      u.getByRole("button", { name: "Continue", exact: true }).click();
    await next();
    assert.match(
      await u.locator("#shipTo").inputValue(),
      /QA Street, Colombo, 01000/,
    );
    await u.locator(".newAddress").click();
    await u.locator("#shipTo").fill("Suite 4, Main Road, Kandy, 20000");
    await next();
    assert.equal(
      await u.locator("#bill option").filter({ hasText: "PickMe" }).count(),
      0,
    );
    await u.locator("#bill select").selectOption("Courier");
    await u.locator('[name=courier][value="Fardar Express"]').check();
    assert.ok((await u.locator("#bill .courierMark").count()) >= 5);
    await u.locator('[name=courier][value="' + product + '"]').check();
    await u
      .locator(".panel.stack .between")
      .filter({ hasText: /725\.50/ })
      .first()
      .waitFor();
    await u.locator(".grand").filter({ hasText: "2,225.50" }).waitFor();
    await u.screenshot({
      path: "output/playwright/courier-step.png",
      fullPage: true,
    });
    await next();
    assert.equal(
      await u
        .locator("#bill option")
        .filter({ hasText: /^Cash$/ })
        .count(),
      0,
    );
    await u.locator("#bill select").selectOption("Bank Transfer");
    const tile = u
      .locator(".depositTiles .serviceChoice")
      .filter({ hasText: product });
    assert.match(await tile.innerText(), /000012345/);
    assert.match(await tile.innerText(), /Test Only/);
    assert.equal(await u.locator("#bill input[type=file]").count(), 0);
    await u
      .locator(".serviceChoice")
      .filter({ hasText: product })
      .locator("input")
      .check();
    await next();
    assert.match(await u.locator(".reviewBill").innerText(), /Kandy/);
    await u.locator("#bill input[type=checkbox]").check();
    await u.getByRole("button", { name: "Place order" }).click();
    await u.waitForURL("**/invoice/*");
    const sale = await db.sale.findFirstOrThrow({ where: { buyer: buyer.id } });
    assert.equal(sale.status, "Payment pending");
    assert.equal(sale.info.bank.accountNumber, "000012345");
    assert.equal(sale.info.charge, 725.5);
    assert.equal(Number(sale.total), 1300 + 725.5 + sale.info.packing);
    assert.ok(sale.info.courierLogo.includes("public-"));
    assert.equal(sale.lines[0].unit, 1300);
    assert.equal(sale.lines[0].extraMonths, 3);
    await u.locator(".deposit input").waitFor();
    await u.screenshot({
      path: "output/playwright/bank-invoice.png",
      fullPage: true,
    });
    await visit(a, "/admin/orders");
    const panel = a.locator("#order-" + sale.id);
    assert.ok(await panel.getByText("Confirmed", { exact: true }).isDisabled());
    await panel.getByText("Upload WhatsApp payment slip").waitFor();
    await visit(u, "/account/orders");
    assert.equal(await u.locator(".orderBody").count(), 0);
    await u.locator(".orderSummary").first().click();
    await u.locator(".deposit input").setInputFiles("public/phone0.webp");
    await submit(u, "Submit payment slip");
    await u.locator(".orderSummary").first().click();
    await u.getByText("Payment slip submitted").waitFor();
    await visit(a, "/admin/orders");
    await panel.getByText("Review bank slip").waitFor();
    await Promise.all([
      a.waitForEvent("load"),
      panel.getByText("Confirmed", { exact: true }).click(),
    ]);
    assert.equal(
      (await db.sale.findUniqueOrThrow({ where: { id: sale.id } })).paid,
      true,
    );
    await panel.locator("[name=tracking]").fill("XM" + tag);
    await Promise.all([
      a.waitForEvent("load"),
      panel.getByRole("button", { name: "Save tracking" }).click(),
    ]);
    await visit(u, "/account/orders");
    await u.locator(".orderSummary").first().click();
    assert.equal(
      await u.locator(".trackParcel").first().getAttribute("href"),
      "https://example.test/track/XM" + tag,
    );
    console.log(
      "Address, custom courier fee, tracking, selected bank, 30% coverage, slip gate and order confirmation passed",
    );
    await visit(u, "/account/notifications");
    assert.doesNotMatch(
      await u.locator(".feed").innerText(),
      /New arrival|Special offer/,
    );
    await visit(u, "/product/" + product);
    await u.locator(".buy .solid").click();
    await visit(u, "/checkout");
    for (let i = 0; i < 4; i++) await next();
    await u.locator("#bill input[type=checkbox]").check();
    await u.getByRole("button", { name: "Place order" }).click();
    await u.waitForURL("**/invoice/*");
    await visit(u, "/account/orders");
    for (let i = 0; i < 2; i++) {
      await u.locator(".orderSummary").nth(i).click();
      assert.equal(await u.locator(".orderBody").count(), 1);
    }
    console.log("Single expanded order, notification content passed");
    await u.locator(".workspaceTools button").first().click();
    await u.getByLabel("Close navigation").click();
    assert.equal(await u.locator(".workspaceDrawer[open]").count(), 0);
    await visit(u, "/product/" + product);
    await u.getByText("Notify me when available").click();
    await u.waitForTimeout(800);
    await visit(u, "/account/notifications");
    await u.getByText("Out of stock · " + product).waitFor();
    await db.stock.update({
      where: { product_warehouse: { product, warehouse: "QA" } },
      data: { qty: 1 },
    });
    await u.reload();
    await u.getByText("Back in stock · " + product).waitFor();
    console.log("Saved product outage and restock alerts passed");
    await visit(u, "/shop");
    await u.locator(".filterSwitch").click();
    await u.locator("details summary").filter({ hasText: "Colour" }).click();
    await u.locator("details summary").filter({ hasText: "Brand" }).click();
    assert.equal(await u.locator(".catalog details[open]").count(), 1);
    await u.getByLabel("Close filters").click();
    assert.equal(await u.locator(".filterOpen").count(), 0);
    console.log("Filter drawer and exclusive disclosure passed");
    await visit(a, "/admin/couriers");
    const service = a
      .locator(".directory details")
      .filter({ hasText: product });
    await service.locator("summary").click();
    await service.locator("[name=active]").uncheck();
    await service.locator("[name=charge]").fill("0");
    await submit(a, "Save courier");
    assert.match(await service.locator("summary").innerText(), /Hidden/);
    await visit(a, "/admin/product?id=" + product);
    await a.locator("[name=allowExtension]").uncheck();
    await submit(a, "Save product");
    await visit(u, "/product/" + product);
    assert.equal(await u.locator(".coverage").count(), 0);
    await visit(u, "/account/edit");
    await u.locator("[name=removeAvatar]").check();
    await submit(u, "Save changes");
    assert.equal(await u.locator(".photoLink img").count(), 0);
    console.log(
      "Courier deactivation, warranty opt-out and photo removal passed",
    );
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
    await db.recordEntry.update({
      where: { id: "settings" },
      data: { data: prev.data },
    });
    await db.$disconnect();
    await browser.close();
  }
}
if (!process.env.DATABASE_URL.endsWith("?schema=qa")) throw Error("QA only");
run().catch((e) => {
  console.error(e);
  process.exit(1);
});
