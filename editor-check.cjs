const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
if (!process.env.DATABASE_URL.endsWith("?schema=qa")) throw Error("QA only");
const db = new (require("@prisma/client").PrismaClient)(),
  id = "EDIT" + Date.now(),
  root = "http://127.0.0.1:3025";
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => console.log(e.message.slice(0, 130)));
  const visit = async (path) => {
    await p.goto(root + path);
    await p.waitForTimeout(550);
  };
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const fill = async (obj) => {
    for (const [k, v] of Object.entries(obj))
      await p
        .locator("[name=" + k + "]")
        .first()
        .fill(v);
  };
  const prev = await db.recordEntry.findUniqueOrThrow({
    where: { id: "settings" },
  });
  try {
    await visit("/admin/login");
    await fill({
      email: "admin@xmart.local",
      password: process.env.ADMIN_PASSWORD,
    });
    await click("Sign In");
    await p.waitForURL(root + "/admin");
    await visit("/admin/product");
    await fill({
      name: id,
      id,
      barcode: id,
      category: "Mobile Phones",
      details: "QA only",
      price: "100",
      trade: "80",
      cost: "60",
    });
    await p.locator("[name=brand]").selectOption("Apple");
    await click("Choose from gallery");
    await p.getByPlaceholder("Search products, brands or codes").fill("iphone");
    await p
      .locator(".pickerGrid button")
      .filter({ hasText: "iphone_001" })
      .first()
      .click();
    await click("Add selected (1)");
    await p
      .locator(".photoEdit input[type=file]")
      .setInputFiles(["public/adapter.webp", "public/battery.webp"]);
    await click("Make main 3");
    await click("Move left 3");
    await p.screenshot({ path: "output/playwright/editor.png" });
    await click("Save product");
    await p.waitForURL("**/admin/products");
    const slots = () =>
      db.recordEntry.findMany({
        where: { id: { startsWith: "image:" + id + "_" } },
        orderBy: { id: "asc" },
      });
    const old = await slots();
    assert.equal(old.length, 3);
    assert.equal(
      (await db.product.findUniqueOrThrow({ where: { id } })).image,
      old[0].data.image,
    );
    await visit("/admin/product?id=" + id);
    await p.locator(".editThumbs img").first().waitFor();
    assert.deepEqual(
      await p
        .locator(".editThumbs img")
        .evaluateAll((els) => els.map((e) => e.getAttribute("src"))),
      old.map((r) => r.data.image),
    );
    await p
      .locator(".editThumbs>div")
      .last()
      .dragTo(p.locator(".editThumbs>div").first());
    await p.setViewportSize({ width: 320, height: 840 });
    await p.waitForTimeout(350);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Save product");
    await p.waitForURL("**/admin/products");
    assert.equal((await slots())[0].data.image, old[2].data.image);
    await visit("/product/" + id);
    await p.locator(".gallery img").first().waitFor();
    assert.ok(
      (
        await p
          .locator(".gallery img")
          .evaluateAll((els) => els.map((e) => e.getAttribute("src")))
      ).includes(old[2].data.image),
    );
    console.log(
      "Mixed gallery and file creation, main photo, arrows, drag reorder, mobile edit and store passed",
    );
    await visit("/admin/settings");
    await p.locator(".bankSettings summary").first().click();
    await p.locator(".bankManage summary").first().click();
    const bank = p.locator(".bankManage").first();
    await bank.locator("[name=branch]").fill("Test branch");
    await click("Save bank account");
    await p.waitForEvent("load");
    await p.locator(".bankSettings summary").first().click();
    await p
      .locator(".bankDetails")
      .filter({ hasText: "Test branch" })
      .first()
      .waitFor();
    await p
      .locator(".methodSettings fieldset")
      .first()
      .locator("input[type=checkbox]")
      .first()
      .uncheck();
    await p
      .locator(".methodSettings fieldset")
      .last()
      .locator("input[type=checkbox]")
      .last()
      .uncheck();
    await click("Save settings");
    await p.waitForEvent("load");
    const now = await db.recordEntry.findUniqueOrThrow({
      where: { id: "settings" },
    });
    assert.ok(
      !now.data.onlinePayments.includes("Cash") &&
        !now.data.deliveryMethods.includes("PickMe"),
    );
    console.log("Bank edits and payment/delivery toggles passed");
  } catch (e) {
    console.error(
      e.message.slice(0, 480),
      p.url(),
      (await p.locator("body").innerText()).slice(-300),
    );
    console.log(
      await p.locator(":invalid").evaluateAll((els) => els.map((x) => x.name)),
    );
    process.exitCode = 1;
  } finally {
    await db.recordEntry.update({
      where: { id: "settings" },
      data: { data: prev.data },
    });
    await b.close();
    await db.$disconnect();
  }
})();
