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
    p.setDefaultTimeout(6500);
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
  const shot = async (p, name) => {
    await p.waitForTimeout(650);
    await p.screenshot({
      path: "output/playwright/" + name + ".png",
      fullPage: true,
    });
  };
  const a = await page(),
    u = await page(),
    v = await page();
  try {
    await visit(u, "/");
    await shot(u, "mobile-home");
    await visit(u, "/wholesale/register");
    await shot(u, "mobile-registration");
    await login(a);
    await visit(a, "/admin/product");
    await fields(a, {
      id: product,
      barcode: product,
      name: product,
      category: "QA",
      brand: "Apple",
      price: 1200,
      trade: 1000,
      minimum: 600,
      cost: 520,
      details: "Test model",
      file: "public/iphone.webp",
    });
    await submit(a, "Save product");
    await a.getByText(product, { exact: true }).first().waitFor();
    console.log("Product upload passed");
    await visit(a, "/admin/purchase");
    await fields(a, { id: product, qty: 10, reason: product, unit: 500 });
    await submit(a, "Receive stock");
    await visit(a, "/admin/inventory");
    await fields(a, {
      id: product,
      to: "Warehouse B",
      qty: 1,
      reason: product,
    });
    await submit(a, "Transfer stock");
    await a.getByText("Warehouse B").first().waitFor();
    console.log("Purchase and transfer passed");
    await visit(a, "/admin/settings");
    await fields(a, { title: "QA " + tag });
    await submit(a, "Save settings");
    await visit(a, "/");
    await a.getByText("QA " + tag).waitFor();
    await visit(a, "/admin/settings");
    await fields(a, { title: "The Latest Smartphones in Colombo" });
    await submit(a, "Save settings");
    console.log("Settings passed");
    for (const [i, p] of [u, v].entries()) {
      await visit(p, "/product/" + product);
      if (!i) {
        await p
          .locator(".buy .counter button")
          .last()
          .click({ clickCount: 9, delay: 30 });
        assert.ok(await p.locator(".buy .counter button").last().isDisabled());
        await p.locator(".buy .solid").click();
        await visit(p, "/cart");
        await p.getByText("Rs. 10,000.00", { exact: true }).waitFor();
        p.once("dialog", (d) => d.accept());
        await p.getByLabel("Remove", { exact: true }).click();
        await p.waitForTimeout(150);
        await visit(a, "/admin/inventory");
        const adjust = a
          .locator("form")
          .filter({ has: a.locator("[name=remove]") });
        await fields(adjust, {
          id: product,
          qty: 9,
          reason: "QA prepare final unit",
        });
        await adjust.locator("[name=remove]").check();
        await submit(a, "Adjust stock");
        console.log("10-unit pricing and stock ceiling passed");
        await visit(p, "/product/" + product);
      }
      await p.locator(".buy .solid").click();
      await visit(p, i ? "/register" : "/wholesale/register");
      const email = "qa" + i + tag + "@example.test";
      const next = () =>
        p.getByRole("button", { name: "Continue", exact: true }).click();
      if (!i) {
        await fields(p, {
          business: product,
          type: "Retailer",
          br: product,
          address: "Test Street",
          city: "Colombo",
          district: "Colombo",
        });
        await next();
        await p.getByRole("button", { name: "Back" }).click();
        assert.equal(await p.locator("[name=business]").inputValue(), product);
        await next();
      }
      await fields(p, {
        ...(!i ? { nic: "912345678V" } : {}),
        first: "Customer",
        last: product + i,
        email,
        phone: "+94" + i + tag,
        whatsapp: "+947" + tag,
      });
      await next();
      if (!i) {
        await fields(p, {
          file: "public/iphone.webp",
          interests: "Mobile Phones",
        });
        await p.getByRole("button", { name: "Back" }).click();
        await next();
        assert.equal(await p.locator(".upload a").count(), 1);
      } else
        await fields(p, {
          city: "Colombo",
          address: "Test Street",
          district: "Colombo",
        });
      await next();
      await fields(p, { password: "testing12345", confirm: "testing12345" });
      await p.locator("form input[type=checkbox]").last().check();
      await submit(p, i ? "Create account" : "Submit Wholesale Application");
      assert.ok(p.url().endsWith("/checkout"));
      await next();
      await next();
      await p.locator("#bill select").first().selectOption("Courier");
      await p.locator("[name=courier][value=Domex]").check();
      await next();
      await p.locator("#bill select").first().selectOption("COD");
      await next();
      await p.locator("#bill input[type=checkbox]").check();
    }
    console.log(
      "Retail and wholesale registration and guest cart merge passed",
    );
    await Promise.all(
      [u, v].map((p) => p.getByRole("button", { name: "Place order" }).click()),
    );
    await Promise.all(
      [u, v].map((p) => p.locator(".invoice,.error").first().waitFor()),
    );
    const winner = [u, v].filter((p) => p.url().includes("/invoice/"));
    assert.equal(winner.length, 1);
    assert.match(winner[0].url(), /\/invoice\/INV\d{7,}/);
    let serial = Number(winner[0].url().split("INV")[1].split("?")[0]);
    await winner[0].locator(".invoice img").last().waitFor();
    await winner[0].locator(".packScene").waitFor();
    await winner[0].waitForTimeout(3200);
    await winner[0]
      .locator(".fulfilment")
      .first()
      .screenshot({ path: "output/playwright/packing.png" });
    console.log("Last unit and invoice passed");
    await visit(a, "/admin/customers");
    const card = a
      .locator(".panel.stack")
      .filter({ hasText: product + "0" })
      .last();
    await card.locator("select").selectOption("Wholesale");
    await Promise.all([a.waitForEvent("load"), card.locator("button").click()]);
    await a
      .locator(".panel.stack")
      .filter({ hasText: product + "0" })
      .last()
      .getByText("Wholesale", { exact: true })
      .first()
      .waitFor({ state: "attached" });
    await visit(u, "/product/" + product);
    await u.getByText("Rs. 1,000.00", { exact: true }).first().waitFor();
    console.log("Customer approval passed");
    const b = await page();
    await login(b);
    await Promise.all([a, b].map((p) => visit(p, "/admin/orders")));
    await Promise.all(
      [a, b].map((p) =>
        p
          .getByRole("button", { name: "Confirmed", exact: true })
          .first()
          .click(),
      ),
    );
    await Promise.all(
      [a, b].map((p) =>
        p
          .locator(
            '.toast, .panel.stack:has-text("' +
              product +
              '") mark:text-is("Confirmed")',
          )
          .first()
          .waitFor(),
      ),
    );
    assert.equal(
      (
        await Promise.all([a, b].map((p) => p.locator(".toast").count()))
      ).reduce((x, y) => x + y),
      1,
    );
    console.log("Concurrent approvals passed");
    await visit(a, "/admin/reports");
    const [download] = await Promise.all([
      a.waitForEvent("download"),
      a.getByText("Excel").click(),
    ]);
    assert.equal(await download.failure(), null);
    console.log("Excel report passed");
    await visit(a, "/admin/bulk");
    const csv = {
      name: "stock.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,qty\n" + product + ",3\nNOTFOUND,2"),
    };
    await a.locator("select").first().selectOption("stock");
    await a.locator("input[type=file]").setInputFiles(csv);
    await a.getByText("1 ready · 1 errors").waitFor();
    await a.getByText("Import valid rows").click();
    await a.getByText("1 imported · 1 errors").waitFor();
    await visit(a, "/admin/bulk");
    await a.locator("select").first().selectOption("stock");
    await a.locator("input[type=file]").setInputFiles(csv);
    await a.getByText("This batch has already been imported.").waitFor();
    console.log("Bulk import passed");
    await visit(a, "/admin/gallery");
    await fields(a, { code: product + "_002", file: "public/phone0.webp" });
    await submit(a, "Save gallery image");
    await visit(a, "/product/" + product);
    assert.equal(
      await a.locator(".gallery > div:first-child button").count(),
      2,
    );
    console.log("Gallery passed");
    for (const state of [
      "Picking",
      "Packed",
      "Handed to courier",
      "Delivered",
    ]) {
      await visit(a, "/admin/orders");
      const panel = a
        .locator(".panel.stack")
        .filter({ hasText: product })
        .first();
      if (state === "Picking") {
        await panel.locator("[name=tracking]").fill(product);
        await Promise.all([
          a.waitForEvent("load"),
          panel.getByText("Save tracking").click(),
        ]);
        const label = panel.getByText("Print courier label");
        await visit(a, await label.getAttribute("href"));
        await a.locator(".sticker .trackingLabel img").waitFor();
        await a
          .locator(".shipLabel")
          .screenshot({ path: "output/playwright/dispatch.png" });
        await a.pdf({
          preferCSSPageSize: true,
          printBackground: true,
          path: "output/invoices/XMART-Courier.pdf",
        });
        assert.ok((await a.locator(".sticker").innerText()).includes("COD"));
        await visit(a, "/admin/orders");
      }
      await Promise.all([
        a.waitForEvent("load"),
        panel.getByRole("button", { name: state, exact: true }).click(),
      ]);
      if (state === "Handed to courier") {
        await visit(winner[0], "/account/orders");
        await winner[0].locator(".orderSummary").first().click();
        await winner[0].locator(".sendScene").first().waitFor();
        await winner[0]
          .locator(".fulfilment")
          .first()
          .screenshot({ path: "output/playwright/handover.png" });
      }
    }
    const customer = winner[0];
    await visit(customer, "/account/notifications");
    await customer
      .getByText("Dispatched · Domex · " + product, { exact: false })
      .first()
      .waitFor();
    await visit(customer, "/account/orders");
    await customer.locator(".orderSummary").first().click();
    await customer.locator(".deliveryLine").first().waitFor();
    const invoice = await customer
      .locator("a[href^='/invoice/']")
      .first()
      .getAttribute("href");
    await visit(customer, "/warranty?id=" + invoice.split("/").pop());
    await customer
      .getByText(/Valid until/)
      .first()
      .waitFor();
    console.log(
      "Courier COD label, dispatch notification, tracking and warranty passed",
    );
    await visit(customer, "/account/returns");
    await fields(customer, {
      item: product,
      qty: 1,
      reason: "Inspect",
      file: "public/phone0.webp",
    });
    await shot(customer, "return-request");
    await submit(customer, "Request return");
    const labelURL = await customer
      .getByText("Printable return label")
      .first()
      .getAttribute("href");
    await visit(customer, labelURL);
    await customer.locator(".sticker img").waitFor();
    await visit(customer, "/account/returns");
    await fields(customer, {
      courier: "Standard",
      tracking: product,
      date: new Date().toISOString().slice(0, 10),
    });
    await submit(customer, "Submit tracking");
    for (const status of ["Received", "Credit"]) {
      await visit(a, "/admin/returns");
      await fields(a, { notes: "Checked", status });
      await submit(a, "Update return");
    }
    await a.getByText("Credit", { exact: true }).first().waitFor();
    console.log("Returns passed");
    await visit(a, "/pos/drawer");
    await fields(a, { amount: 250 });
    await submit(a, "Open drawer");
    await fields(a, { amount: 250 });
    await submit(a, "Close drawer");
    console.log("Cash drawer passed");
    for (const count of [1, 9, 17]) {
      await visit(a, "/pos");
      const select = a.locator(".split select").first();
      await select.selectOption({ index: 1 });
      for (let i = 0; i < count; i++)
        await a.locator(".split button.panel:enabled").nth(i).click();
      await a.locator("#bill input[type=checkbox]").last().check();
      if (count === 1) {
        await a.locator("#bill select").last().selectOption("Split");
        await a.locator("#bill input[type=number]").fill("20");
        await a.getByLabel("Card terminal reference").fill("QA-Terminal");
      }
      await a.getByText("Complete sale").click();
      await a.waitForURL("**/invoice/*");
      const pageCount = async () => {
        const pdf = await a.pdf({ preferCSSPageSize: true });
        return (pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) || [])
          .length;
      };
      await require("./verify-a5.cjs")(a, count);
      if (count === 17)
        await a.pdf({
          preferCSSPageSize: true,
          printBackground: true,
          path: "output/invoices/XMART-A5-17.pdf",
        });
      await a.locator(".invoice select").selectOption("80mm");
      assert.ok(a.url().includes("INV" + String(++serial).padStart(7, "0")));
      await a.locator(".rollQr img").waitFor();
      await a.waitForTimeout(400);
      assert.equal(await a.locator(".rollItem").count(), count);
      await a.pdf({
        preferCSSPageSize: true,
        path: "output/invoices/XMART-80mm-" + count + ".pdf",
      });
      const thermal = await pageCount();
      console.log("Thermal", count, thermal);
      assert.equal(thermal, 1);
    }
  } catch (e) {
    for (const p of [a, u, v])
      console.log(
        p.url(),
        await p.locator(".error").allTextContents(),
        await p
          .locator("input:invalid,select:invalid")
          .evaluateAll((els) => els.map((x) => x.name)),
      );
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
