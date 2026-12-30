const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
  p.setDefaultTimeout(10000);
  const root = "http://127.0.0.1:3017";
  const visit = async (path) => {
    await p.goto(root + path, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(320);
  };
  try {
    p.on("pageerror", (e) => console.log(e.message.slice(0, 100)));
    await visit("/admin/login");
    await p.fill("[name=email]", "admin@xmart.local");
    await p.fill("[name=password]", process.env.ADMIN_PASSWORD);
    await p.getByRole("button", { name: "Sign In", exact: true }).click();
    await p.locator(".board").waitFor();
    await p.getByText("30 days", { exact: true }).click();
    await p.getByLabel("Sales channel").selectOption("POS");
    await p.keyboard.press("Control+k");
    await p.getByPlaceholder("Find a page").fill("product");
    await p.getByLabel("Close search").click();
    await p.getByLabel("Toggle sidebar").click();
    await p.locator(".office.mini").waitFor();
    await p.getByLabel("Toggle sidebar").click();
    let fails = [];
    for (const width of [1440, 390, 320, 768, 1024]) {
      await p.setViewportSize({ width, height: 940 });
      for (const path of [
        "/admin",
        "/admin/staff",
        "/admin/products",
        "/admin/orders",
        "/admin/customers",
        "/admin/inventory",
        "/admin/settings",
        "/admin/suppliers",
        "/pos",
        "/pos/new",
        "/pos/orders",
      ]) {
        await visit(path);
        await p.locator(".office").waitFor();
        if (path === "/admin/staff")
          await p.locator("summary").filter({ hasText: "Create role" }).click();
        if (width >= 981) await p.locator(".side nav a").first().waitFor();
        if (path === "/admin/staff") await p.waitForTimeout(400);
        if (width === 390 && path === "/admin") {
          await p
            .getByRole("button", { name: "Administration", exact: true })
            .click();
          await p.locator("dialog[open] nav a").first().waitFor();
          await p.waitForTimeout(450);
          await p.screenshot({ path: "output/playwright/office-drawer.png" });
          await p.keyboard.press("Escape");
        }
        let diff = await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (diff > 0) fails.push([width, path, diff]);
        if (
          [1440, 390].includes(width) &&
          ["/admin", "/admin/staff", "/pos"].includes(path)
        )
          await p.screenshot({
            path:
              "output/playwright/studio" +
              width +
              path.replaceAll("/", "-") +
              ".png",
          });
      }
      console.log(width, fails);
    }
    assert.deepEqual(fails, []);
  } finally {
    await browser.close();
  }
})();
