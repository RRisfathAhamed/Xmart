const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(7000);
    const root = "http://127.0.0.1:3018";
    await p.goto(root + "/admin/login");
    await p.waitForTimeout(400);
    await p.locator("[name=email]").first().fill("admin@xmart.local");
    await p.locator("[name=password]").first().fill(process.env.ADMIN_PASSWORD);
    await p.getByRole("button", { name: "Sign In", exact: true }).click();
    await p.waitForURL("**/admin");
    await p.goto(root + "/pos");
    await p.waitForTimeout(550);
    await p.locator(".split select").first().selectOption({ index: 1 });
    let tile = p.locator(".split button.panel:enabled").first();
    const n = parseInt(await tile.locator("small").innerText());
    assert.ok(n > 0);
    await tile.click();
    await p.waitForTimeout(400);
    const setQty = async (qty) => {
      await p.evaluate((qty) => {
        const k = Object.keys(localStorage).find((k) =>
          /^pos-cart-\d+$/.test(k),
        );
        const id = Object.keys(JSON.parse(localStorage[k]))[0];
        localStorage[k] = JSON.stringify({ [id]: qty });
      }, qty);
      await p.reload();
      await p.waitForTimeout(450);
      await p.locator(".split select").first().selectOption({ index: 1 });
    };
    await setQty(n);
    assert.ok(await p.locator(".cartline .counter button").last().isDisabled());
    await setQty(n + 1);
    await p
      .getByText(/insufficient stock/i)
      .first()
      .waitFor();
    assert.ok(
      await p.getByRole("button", { name: "Complete sale" }).isDisabled(),
    );
    console.log("POS ceiling and restored over-limit bill blocked", n);
  } finally {
    await b.close();
  }
})();
