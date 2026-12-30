const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    async function visit(path) {
      const response = await p.goto("http://127.0.0.1:3017" + path);
      assert.equal(response.status(), 200);
      await p.waitForTimeout(280);
    }
    await visit("/");
    await p.getByLabel("Search", { exact: true }).click();
    await p.locator("input[name=q]").fill("iphone");
    await p.locator(".suggestions a").first().waitFor();
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    await p.waitForURL("**/search?**");
    await visit("/shop");
    await p.locator(".filterSwitch").click();
    await p.locator("summary").filter({ hasText: "Colour" }).click();
    await p.locator("aside label").filter({ hasText: "Pink" }).click();
    await p.waitForFunction(
      () => document.querySelectorAll("article").length === 1,
    );
    await p.getByText("Reset", { exact: true }).click();
    await p.locator(".applyFilters").click();
    await p.getByLabel("Sort products").selectOption("Lowest price");
    await p.locator(".compareLine button").nth(0).click();
    await p.locator(".compareLine button").nth(1).click();
    await p.locator(".compareBar a").click();
    await p.locator(".comparison img").nth(1).waitFor();
    await visit("/product/iphone");
    await p.getByLabel("Enlarge photo").click();
    await p.locator("dialog[open]").waitFor();
    await p.keyboard.press("Escape");
    await p.locator(".buy .solid").click();
    await visit("/cart");
    await p.getByText("Save for later").click();
    await visit("/wishlist");
    await p.getByText("Move to cart").click();
    await visit("/cart");
    await p.locator(".cartline").waitFor();
    await p.locator('main a[href="/checkout"]').click();
    await p.waitForURL("**/login?**");
    await visit("/wholesale/register");
    const next = () => p.getByText("Continue", { exact: true }).click();
    for (const [key, val] of Object.entries({
      business: "Test",
      br: "123",
      address: "Street",
      city: "Colombo",
    }))
      await p.fill("[name=" + key + "]", val);
    await p.selectOption("[name=district]", "Colombo");
    await p.selectOption("[name=type]", "Retailer");
    await next();
    for (const [key, val] of Object.entries({
      first: "Test",
      last: "Example",
      nic: "123456789V",
      phone: "+94710000000",
      whatsapp: "+94710000000",
      email: "qa@example.test",
    }))
      await p.fill("[name=" + key + "]", val);
    await next();
    const input = p.locator(".upload input");
    await input.setInputFiles("package.json");
    await p.locator(".upload [role=alert]").waitFor();
    await input.setInputFiles("app/icon.png");
    await p.locator(".upload a").waitFor();
    await p.locator(".upload button").last().click();
    assert.equal(await p.locator(".upload a").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "Search, filter, sort, compare, gallery, cart, wishlist, login redirect and BR preview passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
